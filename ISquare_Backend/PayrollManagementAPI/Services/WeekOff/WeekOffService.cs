using System.Text.RegularExpressions;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.WeekOff;
using WeekOffEntity = CompanyPlatform.Core.Models.HRMS.WeekOff;

namespace PayrollManagementAPI.Services.WeekOff
{
    public class WeekOffService : IWeekOffService
    {
        private readonly ApplicationDBContext _db;
        private readonly ILogger<WeekOffService> _logger;

        public const string TypeAllEmployees = "All Employees";
        public const string TypeSpecificPlant = "Specific Plant";
        public const string TypeSpecificEmployees = "Specific Employees";

        private static readonly IReadOnlyDictionary<string, (int Number, string CanonicalName)> CanonicalDays =
            new Dictionary<string, (int, string)>(StringComparer.OrdinalIgnoreCase)
            {
                ["Monday"] = (1, "Monday"),
                ["Tuesday"] = (2, "Tuesday"),
                ["Wednesday"] = (3, "Wednesday"),
                ["Thursday"] = (4, "Thursday"),
                ["Friday"] = (5, "Friday"),
                ["Saturday"] = (6, "Saturday"),
                ["Sunday"] = (7, "Sunday"),
            };

        public WeekOffService(ApplicationDBContext db, ILogger<WeekOffService> logger)
        {
            _db = db;
            _logger = logger;
        }

        private static string NormalizeName(string? value)
            => Regex.Replace((value ?? string.Empty).Trim(), @"\s+", " ");

        private static string NormalizeAssignmentType(string? value)
        {
            var normalized = NormalizeName(value);
            if (string.Equals(normalized, TypeAllEmployees, StringComparison.OrdinalIgnoreCase))
                return TypeAllEmployees;
            if (string.Equals(normalized, TypeSpecificPlant, StringComparison.OrdinalIgnoreCase))
                return TypeSpecificPlant;
            if (string.Equals(normalized, TypeSpecificEmployees, StringComparison.OrdinalIgnoreCase))
                return TypeSpecificEmployees;

            throw new ArgumentException(
                "Assignment Type must be 'All Employees', 'Specific Plant', or 'Specific Employees'.");
        }

        private static List<(int Number, string Name)> NormalizeWeekDays(IEnumerable<string>? rawDays)
        {
            var result = new Dictionary<int, string>();
            if (rawDays != null)
            {
                foreach (var day in rawDays)
                {
                    var key = (day ?? string.Empty).Trim();
                    if (string.IsNullOrEmpty(key)) continue;
                    if (!CanonicalDays.TryGetValue(key, out var mapped))
                    {
                        throw new ArgumentException($"Invalid week day '{key}'. Valid values are Monday through Sunday.");
                    }
                    result[mapped.Number] = mapped.CanonicalName;
                }
            }

            if (result.Count == 0)
            {
                throw new ArgumentException("Please select at least one week day.");
            }

            return result
                .OrderBy(kvp => kvp.Key)
                .Select(kvp => (kvp.Key, kvp.Value))
                .ToList();
        }

        private async Task<(
            string WeekOffName,
            string AssignmentType,
            int? WorkLocationId,
            List<int> EmployeeIds,
            List<(int Number, string Name)> Days
        )> ValidateAndNormalizeInputAsync(SaveWeekOffDto dto, int? excludeId = null)
        {
            var weekOffName = NormalizeName(dto.WeekOffName);
            if (string.IsNullOrWhiteSpace(weekOffName))
                throw new ArgumentException("Week Off Name is required.");

            if (weekOffName.Length > 150)
                throw new ArgumentException("Week Off Name cannot exceed 150 characters.");

            var assignmentType = NormalizeAssignmentType(dto.AssignmentType);
            var days = NormalizeWeekDays(dto.WeekDays);

            var duplicateNameExists = await _db.WeekOffs
                .AnyAsync(w =>
                    !w.IsDeleted &&
                    (!excludeId.HasValue || w.Id != excludeId.Value) &&
                    w.WeekOffName.ToLower() == weekOffName.ToLower());

            if (duplicateNameExists)
                throw new InvalidOperationException($"A week off configuration named '{weekOffName}' already exists.");

            int? workLocationId = null;
            var employeeIds = new List<int>();

            if (assignmentType == TypeSpecificPlant)
            {
                if (!dto.WorkLocationId.HasValue || dto.WorkLocationId.Value <= 0)
                    throw new ArgumentException("Please select a valid Plant (Work Location).");

                var plantExists = await _db.WorkLocations
                    .AnyAsync(l => l.ID == dto.WorkLocationId.Value && !l.IsDeleted && l.IsActive);

                if (!plantExists)
                    throw new ArgumentException("Selected Plant was not found or is inactive.");

                workLocationId = dto.WorkLocationId.Value;

                if (dto.IsActive)
                {
                    var conflictingPlant = await _db.WeekOffs
                        .AsNoTracking()
                        .Where(w =>
                            !w.IsDeleted &&
                            w.IsActive &&
                            w.AssignmentType == TypeSpecificPlant &&
                            w.WorkLocationId == workLocationId &&
                            (!excludeId.HasValue || w.Id != excludeId.Value))
                        .Select(w => w.WeekOffName)
                        .FirstOrDefaultAsync();

                    if (conflictingPlant != null)
                    {
                        throw new InvalidOperationException(
                            $"An active week off configuration ('{conflictingPlant}') already exists for this Plant. Deactivate or edit the existing one first.");
                    }
                }
            }
            else if (assignmentType == TypeSpecificEmployees)
            {
                employeeIds = (dto.EmployeeIds ?? new List<int>())
                    .Where(id => id > 0)
                    .Distinct()
                    .ToList();

                if (employeeIds.Count == 0)
                    throw new ArgumentException("Please select at least one employee.");

                var validEmployeeIds = await _db.Tbl_Employee
                    .Where(e => !e.IsDeleted && e.IsActive && employeeIds.Contains(e.ID))
                    .Select(e => e.ID)
                    .ToListAsync();

                if (validEmployeeIds.Count != employeeIds.Count)
                    throw new ArgumentException("One or more selected employees were not found or are inactive.");

                if (dto.IsActive)
                {
                    var conflicts = await _db.WeekOffEmployees
                        .AsNoTracking()
                        .Where(we =>
                            !we.IsDeleted &&
                            we.IsActive &&
                            employeeIds.Contains(we.EmployeeId) &&
                            we.WeekOff != null &&
                            !we.WeekOff.IsDeleted &&
                            we.WeekOff.IsActive &&
                            we.WeekOff.AssignmentType == TypeSpecificEmployees &&
                            (!excludeId.HasValue || we.WeekOffId != excludeId.Value))
                        .Select(we => new
                        {
                            we.EmployeeId,
                            EmployeeName = we.Employee != null
                                ? ((we.Employee.FirstName ?? "") + " " + (we.Employee.LastName ?? "")).Trim()
                                : $"Employee #{we.EmployeeId}",
                            WeekOffName = we.WeekOff!.WeekOffName
                        })
                        .ToListAsync();

                    if (conflicts.Count > 0)
                    {
                        var sampleNames = string.Join(", ", conflicts.Select(c => $"{c.EmployeeName} ({c.WeekOffName})").Distinct().Take(3));
                        throw new InvalidOperationException(
                            $"Selected employee(s) already belong to an active employee-specific week off configuration: {sampleNames}.");
                    }
                }
            }
            else
            {
                // All Employees
                if (dto.IsActive)
                {
                    var existingGlobal = await _db.WeekOffs
                        .AsNoTracking()
                        .Where(w =>
                            !w.IsDeleted &&
                            w.IsActive &&
                            w.AssignmentType == TypeAllEmployees &&
                            (!excludeId.HasValue || w.Id != excludeId.Value))
                        .Select(w => w.WeekOffName)
                        .FirstOrDefaultAsync();

                    if (existingGlobal != null)
                    {
                        throw new InvalidOperationException(
                            $"An active 'All Employees' week off configuration ('{existingGlobal}') already exists. Deactivate or edit it instead.");
                    }
                }
            }

            return (weekOffName, assignmentType, workLocationId, employeeIds, days);
        }

        private async Task<List<WeekOffDto>> MapListAsync(IQueryable<WeekOffEntity> query)
        {
            var entities = await query
                .AsNoTracking()
                .Include(w => w.WorkLocation)
                .Include(w => w.WeekOffDays)
                .Include(w => w.WeekOffEmployees.Where(we => !we.IsDeleted && we.IsActive))
                    .ThenInclude(we => we.Employee!)
                        .ThenInclude(e => e.WorkLocation)
                .OrderByDescending(w => w.CreatedDate)
                .ThenByDescending(w => w.Id)
                .ToListAsync();

            var needsGlobalCount = entities.Any(e => e.AssignmentType == TypeAllEmployees);
            var plantIds = entities
                .Where(e => e.AssignmentType == TypeSpecificPlant && e.WorkLocationId.HasValue)
                .Select(e => e.WorkLocationId!.Value)
                .Distinct()
                .ToList();

            var totalActiveEmployees = needsGlobalCount
                ? await _db.Tbl_Employee.CountAsync(e => !e.IsDeleted && e.IsActive)
                : 0;

            var plantEmployeeCounts = plantIds.Count > 0
                ? await _db.Tbl_Employee
                    .Where(e => !e.IsDeleted && e.IsActive && e.WorkLocationID.HasValue && plantIds.Contains(e.WorkLocationID.Value))
                    .GroupBy(e => e.WorkLocationID!.Value)
                    .Select(g => new { WorkLocationId = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(x => x.WorkLocationId, x => x.Count)
                : new Dictionary<int, int>();

            return entities.Select(w =>
            {
                var assignedEmployees = w.AssignmentType == TypeSpecificEmployees
                    ? w.WeekOffEmployees
                        .Where(we => !we.IsDeleted && we.IsActive && we.Employee != null && !we.Employee.IsDeleted && we.Employee.IsActive)
                        .OrderBy(we => we.Employee!.FirstName)
                        .ThenBy(we => we.Employee!.LastName)
                        .Select(we => new WeekOffAssignedEmployeeDto
                        {
                            EmployeeId = we.EmployeeId,
                            EmployeeCode = we.Employee!.EmployeeCode,
                            EmployeeName = $"{we.Employee.FirstName} {we.Employee.LastName}".Trim(),
                            PlantName = we.Employee.WorkLocation?.LocationName
                        })
                        .ToList()
                    : new List<WeekOffAssignedEmployeeDto>();

                int empCount = w.AssignmentType switch
                {
                    TypeAllEmployees => totalActiveEmployees,
                    TypeSpecificPlant => w.WorkLocationId.HasValue && plantEmployeeCounts.TryGetValue(w.WorkLocationId.Value, out var cnt) ? cnt : 0,
                    TypeSpecificEmployees => assignedEmployees.Count,
                    _ => 0
                };

                return new WeekOffDto
                {
                    Id = w.Id,
                    WeekOffName = w.WeekOffName,
                    AssignmentType = w.AssignmentType,
                    WorkLocationId = w.WorkLocationId,
                    PlantName = w.WorkLocation != null && !w.WorkLocation.IsDeleted
                        ? w.WorkLocation.LocationName
                        : null,
                    EmployeeCount = empCount,
                    WeekDays = w.WeekOffDays
                        .OrderBy(d => d.DayNumber)
                        .Select(d => d.DayName)
                        .ToList(),
                    EmployeeIds = assignedEmployees.Select(e => e.EmployeeId).ToList(),
                    Employees = assignedEmployees,
                    IsActive = w.IsActive,
                    CreatedDate = w.CreatedDate,
                    UpdatedDate = w.UpdatedDate
                };
            }).ToList();
        }

        public async Task<List<WeekOffDto>> GetAllAsync(
            string? search = null,
            string? assignmentType = null,
            int? workLocationId = null,
            bool? isActive = null)
        {
            var query = _db.WeekOffs.Where(w => !w.IsDeleted);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim().ToLower();
                query = query.Where(w => w.WeekOffName.ToLower().Contains(s));
            }

            if (!string.IsNullOrWhiteSpace(assignmentType) && !string.Equals(assignmentType, "All", StringComparison.OrdinalIgnoreCase))
            {
                var typeNormalized = NormalizeName(assignmentType);
                query = query.Where(w => w.AssignmentType == typeNormalized);
            }

            if (workLocationId.HasValue && workLocationId.Value > 0)
            {
                query = query.Where(w => w.WorkLocationId == workLocationId.Value);
            }

            if (isActive.HasValue)
            {
                query = query.Where(w => w.IsActive == isActive.Value);
            }

            return await MapListAsync(query);
        }

        public async Task<WeekOffSummaryDto> GetSummaryAsync()
        {
            var configs = await _db.WeekOffs
                .AsNoTracking()
                .Where(w => !w.IsDeleted)
                .Select(w => new
                {
                    w.Id,
                    w.IsActive,
                    w.AssignmentType,
                    w.WorkLocationId
                })
                .ToListAsync();

            var activeConfigs = configs.Where(c => c.IsActive).ToList();

            int assignedEmployees = 0;
            if (activeConfigs.Any(c => c.AssignmentType == TypeAllEmployees))
            {
                assignedEmployees = await _db.Tbl_Employee
                    .CountAsync(e => !e.IsDeleted && e.IsActive);
            }
            else if (activeConfigs.Count > 0)
            {
                var plantIds = activeConfigs
                    .Where(c => c.AssignmentType == TypeSpecificPlant && c.WorkLocationId.HasValue)
                    .Select(c => c.WorkLocationId!.Value)
                    .Distinct()
                    .ToList();

                var specificConfigIds = activeConfigs
                    .Where(c => c.AssignmentType == TypeSpecificEmployees)
                    .Select(c => c.Id)
                    .ToList();

                var plantEmpIds = plantIds.Count > 0
                    ? await _db.Tbl_Employee
                        .Where(e => !e.IsDeleted && e.IsActive && e.WorkLocationID.HasValue && plantIds.Contains(e.WorkLocationID.Value))
                        .Select(e => e.ID)
                        .ToListAsync()
                    : new List<int>();

                var specificEmpIds = specificConfigIds.Count > 0
                    ? await _db.WeekOffEmployees
                        .Where(we => !we.IsDeleted && we.IsActive && specificConfigIds.Contains(we.WeekOffId) && we.Employee != null && !we.Employee.IsDeleted && we.Employee.IsActive)
                        .Select(we => we.EmployeeId)
                        .ToListAsync()
                    : new List<int>();

                assignedEmployees = plantEmpIds.Union(specificEmpIds).Count();
            }

            return new WeekOffSummaryDto
            {
                TotalConfigurations = configs.Count,
                ActiveConfigurations = activeConfigs.Count,
                InactiveConfigurations = configs.Count - activeConfigs.Count,
                TotalAssignedEmployees = assignedEmployees
            };
        }

        public async Task<WeekOffDto?> GetByIdAsync(int id)
        {
            var items = await MapListAsync(_db.WeekOffs.Where(w => w.Id == id && !w.IsDeleted));
            return items.FirstOrDefault();
        }

        public async Task<WeekOffDto> CreateAsync(SaveWeekOffDto dto, int callerEmployeeId)
        {
            var (weekOffName, assignmentType, workLocationId, employeeIds, days) =
                await ValidateAndNormalizeInputAsync(dto);

            var entity = new WeekOffEntity
            {
                WeekOffName = weekOffName,
                AssignmentType = assignmentType,
                WorkLocationId = workLocationId,
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedBy = callerEmployeeId,
                CreatedDate = DateTime.UtcNow
            };

            foreach (var day in days)
            {
                entity.WeekOffDays.Add(new WeekOffDay
                {
                    DayNumber = day.Number,
                    DayName = day.Name
                });
            }

            foreach (var empId in employeeIds)
            {
                entity.WeekOffEmployees.Add(new WeekOffEmployee
                {
                    EmployeeId = empId,
                    IsActive = true,
                    IsDeleted = false,
                    CreatedDate = DateTime.UtcNow
                });
            }

            _db.WeekOffs.Add(entity);
            await _db.SaveChangesAsync();

            _logger.LogInformation("Created WeekOff configuration {Id}: {Name} ({Type})", entity.Id, entity.WeekOffName, entity.AssignmentType);

            return (await GetByIdAsync(entity.Id))!;
        }

        public async Task<WeekOffDto?> UpdateAsync(int id, SaveWeekOffDto dto, int callerEmployeeId)
        {
            var entity = await _db.WeekOffs
                .Include(w => w.WeekOffDays)
                .Include(w => w.WeekOffEmployees)
                .FirstOrDefaultAsync(w => w.Id == id && !w.IsDeleted);

            if (entity == null)
                return null;

            var (weekOffName, assignmentType, workLocationId, employeeIds, days) =
                await ValidateAndNormalizeInputAsync(dto, excludeId: id);

            entity.WeekOffName = weekOffName;
            entity.AssignmentType = assignmentType;
            entity.WorkLocationId = workLocationId;
            entity.IsActive = dto.IsActive;
            entity.UpdatedBy = callerEmployeeId;
            entity.UpdatedDate = DateTime.UtcNow;

            // Sync week days cleanly without violating unique (WeekOffId, DayNumber)
            var targetDayNumbers = days.Select(d => d.Number).ToHashSet();
            var daysToRemove = entity.WeekOffDays.Where(d => !targetDayNumbers.Contains(d.DayNumber)).ToList();
            foreach (var rem in daysToRemove)
            {
                _db.WeekOffDays.Remove(rem);
            }

            var existingDayNumbers = entity.WeekOffDays
                .Where(d => targetDayNumbers.Contains(d.DayNumber))
                .Select(d => d.DayNumber)
                .ToHashSet();

            foreach (var day in days)
            {
                if (!existingDayNumbers.Contains(day.Number))
                {
                    entity.WeekOffDays.Add(new WeekOffDay
                    {
                        WeekOffId = entity.Id,
                        DayNumber = day.Number,
                        DayName = day.Name
                    });
                }
            }

            // Sync employee mappings cleanly
            var targetEmpSet = employeeIds.ToHashSet();
            foreach (var existingMap in entity.WeekOffEmployees)
            {
                if (targetEmpSet.Contains(existingMap.EmployeeId))
                {
                    existingMap.IsActive = true;
                    existingMap.IsDeleted = false;
                }
                else
                {
                    existingMap.IsActive = false;
                    existingMap.IsDeleted = true;
                }
            }

            var existingEmpSet = entity.WeekOffEmployees.Select(we => we.EmployeeId).ToHashSet();
            foreach (var empId in employeeIds)
            {
                if (!existingEmpSet.Contains(empId))
                {
                    entity.WeekOffEmployees.Add(new WeekOffEmployee
                    {
                        WeekOffId = entity.Id,
                        EmployeeId = empId,
                        IsActive = true,
                        IsDeleted = false,
                        CreatedDate = DateTime.UtcNow
                    });
                }
            }

            await _db.SaveChangesAsync();

            _logger.LogInformation("Updated WeekOff configuration {Id}: {Name} ({Type})", entity.Id, entity.WeekOffName, entity.AssignmentType);

            return await GetByIdAsync(entity.Id);
        }

        public async Task<bool> DeleteAsync(int id, int callerEmployeeId)
        {
            var entity = await _db.WeekOffs
                .Include(w => w.WeekOffEmployees)
                .FirstOrDefaultAsync(w => w.Id == id && !w.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.IsActive = false;
            entity.UpdatedBy = callerEmployeeId;
            entity.UpdatedDate = DateTime.UtcNow;

            foreach (var empMap in entity.WeekOffEmployees)
            {
                empMap.IsActive = false;
                empMap.IsDeleted = true;
            }

            await _db.SaveChangesAsync();

            _logger.LogInformation("Soft-deleted WeekOff configuration {Id}: {Name}", entity.Id, entity.WeekOffName);
            return true;
        }

        public async Task<EffectiveEmployeeWeekOffDto?> ResolveEmployeeWeekOffAsync(int employeeId)
        {
            var employee = await _db.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.WorkLocation)
                .FirstOrDefaultAsync(e => e.ID == employeeId && !e.IsDeleted && e.IsActive);

            if (employee == null)
                return null;

            // Precedence 1: Specific Employees
            var matched = await _db.WeekOffs
                .AsNoTracking()
                .Include(w => w.WeekOffDays)
                .Where(w =>
                    !w.IsDeleted &&
                    w.IsActive &&
                    w.AssignmentType == TypeSpecificEmployees &&
                    w.WeekOffEmployees.Any(we => !we.IsDeleted && we.IsActive && we.EmployeeId == employeeId))
                .FirstOrDefaultAsync();

            string? precedenceSource = matched != null ? "Employee Override (Specific Employees)" : null;

            // Precedence 2: Specific Plant
            if (matched == null && employee.WorkLocationID.HasValue)
            {
                matched = await _db.WeekOffs
                    .AsNoTracking()
                    .Include(w => w.WeekOffDays)
                    .FirstOrDefaultAsync(w =>
                        !w.IsDeleted &&
                        w.IsActive &&
                        w.AssignmentType == TypeSpecificPlant &&
                        w.WorkLocationId == employee.WorkLocationID.Value);

                if (matched != null)
                    precedenceSource = "Plant Configuration (Specific Plant)";
            }

            // Precedence 3: All Employees
            if (matched == null)
            {
                matched = await _db.WeekOffs
                    .AsNoTracking()
                    .Include(w => w.WeekOffDays)
                    .FirstOrDefaultAsync(w =>
                        !w.IsDeleted &&
                        w.IsActive &&
                        w.AssignmentType == TypeAllEmployees);

                if (matched != null)
                    precedenceSource = "Organization Default (All Employees)";
            }

            return new EffectiveEmployeeWeekOffDto
            {
                EmployeeId = employee.ID,
                EmployeeCode = employee.EmployeeCode,
                EmployeeName = $"{employee.FirstName} {employee.LastName}".Trim(),
                WorkLocationId = employee.WorkLocationID,
                PlantName = employee.WorkLocation?.LocationName,
                WeekOffId = matched?.Id,
                WeekOffName = matched?.WeekOffName,
                AssignmentType = matched?.AssignmentType,
                PrecedenceSource = precedenceSource,
                WeekDays = matched != null
                    ? matched.WeekOffDays.OrderBy(d => d.DayNumber).Select(d => d.DayName).ToList()
                    : new List<string>()
            };
        }
    }
}

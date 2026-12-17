using System.Data;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using CompanyPlatform.CRM.DTO.Quotation;
using CompanyPlatform.Core.Repository;
using CompanyPlatform.CRM.Services.Inventory;
using CompanyPlatform.CRM.Services.Notification;
using QuotationModel =
    CompanyPlatform.Core.Models.CRM.Quotation;
using EnquiryModel = CompanyPlatform.Core.Models.CRM.Enquiry;
using CompanyModel = CompanyPlatform.Core.Models.CRM.Company;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using BDEUserModel = CompanyPlatform.Core.Models.CRM.BDEUser;
using NotificationModel = CompanyPlatform.Core.Models.CRM.Notification.Notifications;

namespace CompanyPlatform.CRM.Services.Quotation
{
    public class QuotationService : IQuotationService
    {
        private readonly ApplicationDBContext _context;
        private readonly IRepositories<QuotationModel> _repository;
        private readonly IRepositories<EnquiryModel> _enquiryRepository;
        private readonly IRepositories<CompanyModel> _companyRepository;
        private readonly IRepositories<EmployeeModel> _employeeRepository;
        private readonly IRepositories<BDEUserModel> _bdeUserRepository;
        private readonly IRepositories<NotificationModel> _notificationRepository;
        private readonly INotificationHelper _notificationHelper;
        private readonly IInventoryService _inventoryService;
        private readonly ILogger<QuotationService> _logger;

        // NOTE: Annual sequence reset policy is isolated here pending client confirmation.
        // True = sequence resets per calendar year (IA/01/2026, IA/01/2027); False = continuous across years.
        private const bool ResetSequenceAnnually = true;

        public QuotationService(
            ApplicationDBContext context,
            IRepositories<QuotationModel> repository,
            IRepositories<EnquiryModel> enquiryRepository,
            IRepositories<CompanyModel> companyRepository,
            IRepositories<EmployeeModel> employeeRepository,
            IRepositories<BDEUserModel> bdeUserRepository,
            IRepositories<NotificationModel> notificationRepository,
            INotificationHelper notificationHelper,
            IInventoryService inventoryService,
            ILogger<QuotationService> logger)
        {
            _context = context;
            _repository = repository;
            _enquiryRepository = enquiryRepository;
            _companyRepository = companyRepository;
            _employeeRepository = employeeRepository;
            _bdeUserRepository = bdeUserRepository;
            _notificationRepository = notificationRepository;
            _notificationHelper = notificationHelper;
            _inventoryService = inventoryService;
            _logger = logger;
        }

        private static bool IsReleasedQuotationStatus(string? status)
        {
            var s = (status ?? string.Empty).Trim();
            return s.Equals("Lost", StringComparison.OrdinalIgnoreCase) ||
                   s.Equals("Cancelled", StringComparison.OrdinalIgnoreCase);
        }

        private async Task SyncQuotationStockOnStatusChangeAsync(
            QuotationModel quotation,
            string? oldStatus,
            string? newStatus)
        {
            bool wasReleased = IsReleasedQuotationStatus(oldStatus);
            bool isNowReleased = IsReleasedQuotationStatus(newStatus);
            if (wasReleased == isNowReleased)
                return;

            var items = await _context.QuotationItems
                .AsNoTracking()
                .Where(i => i.QuotationId == quotation.QuotationId && !i.IsDeleted)
                .ToListAsync();

            foreach (var item in items)
            {
                int? productId = item.ProductId;
                if ((!productId.HasValue || productId.Value <= 0) && !string.IsNullOrWhiteSpace(item.ItemCode))
                {
                    var code = item.ItemCode.Trim();
                    productId = await _context.Products
                        .AsNoTracking()
                        .Where(p => !p.IsDeleted && p.IsActive && p.ItemCode == code)
                        .Select(p => (int?)p.ProductId)
                        .FirstOrDefaultAsync();
                }

                int qty = (int)Math.Round(item.Quantity, MidpointRounding.AwayFromZero);
                if (!productId.HasValue || productId.Value <= 0 || qty <= 0)
                    continue;

                if (isNowReleased)
                {
                    await _inventoryService.ApplyQuotationStockMovementAsync(
                        productId.Value,
                        qty,
                        quotation.QuotationId,
                        quotation.QuotationNumber,
                        "Quotation Stock In",
                        $"Quotation {quotation.QuotationNumber} marked {newStatus}",
                        throwIfInsufficient: false);
                }
                else
                {
                    await _inventoryService.ApplyQuotationStockMovementAsync(
                        productId.Value,
                        -qty,
                        quotation.QuotationId,
                        quotation.QuotationNumber,
                        "Quotation Stock Out",
                        $"Quotation {quotation.QuotationNumber} reactivated ({newStatus})",
                        throwIfInsufficient: true);
                }
            }
        }

        private static string GetEmployeeFullName(EmployeeModel emp)
        {
            return string.Join(" ", new[] { emp.FirstName, emp.LastName }
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s.Trim()));
        }

        private static string BuildDirectorPrefix(EmployeeModel director)
        {
            var first = (director.FirstName ?? string.Empty).Trim();
            var last = (director.LastName ?? string.Empty).Trim();

            if (!string.IsNullOrEmpty(first) && !string.IsNullOrEmpty(last))
            {
                return $"{char.ToUpperInvariant(first[0])}{char.ToUpperInvariant(last[0])}";
            }

            var combined = $"{first} {last}".Trim();
            var tokens = combined.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (tokens.Length >= 2)
            {
                return $"{char.ToUpperInvariant(tokens[0][0])}{char.ToUpperInvariant(tokens[1][0])}";
            }

            if (combined.Length >= 2)
            {
                return combined.Substring(0, 2).ToUpperInvariant();
            }

            if (combined.Length == 1)
            {
                return combined.ToUpperInvariant();
            }

            throw new ArgumentException($"Director employee #{director.ID} does not have a valid name for quotation prefix generation.");
        }

        private static EmployeeModel? WalkUpToDirector(
            int startEmployeeId,
            Dictionary<int, EmployeeModel> empById,
            HashSet<int> knownDirectorIds)
        {
            var visited = new HashSet<int>();
            int? currentId = startEmployeeId;
            EmployeeModel? lastSeen = null;

            for (int depth = 0; depth < 10 && currentId.HasValue && currentId.Value > 0; depth++)
            {
                if (!visited.Add(currentId.Value))
                    break;

                if (!empById.TryGetValue(currentId.Value, out var emp))
                    break;

                lastSeen = emp;
                var designationName = emp.Designation?.DesignationName ?? string.Empty;
                var levelName = emp.Level?.LevelName ?? string.Empty;
                if (knownDirectorIds.Contains(emp.ID) ||
                    designationName.Contains("Director", StringComparison.OrdinalIgnoreCase) ||
                    levelName.Contains("Director", StringComparison.OrdinalIgnoreCase))
                {
                    return emp;
                }

                currentId = emp.ReportingTo;
            }

            return lastSeen != null && (!lastSeen.ReportingTo.HasValue || lastSeen.ReportingTo.Value <= 0)
                ? lastSeen
                : null;
        }

        private async Task<(EmployeeModel? Director, EmployeeModel? SalesExec)> ResolveDirectorAndSalesExecAsync(
            int customerId,
            int? enquiryId,
            string? userIdOrEmpId = null)
        {
            var employees = await _context.Tbl_Employee
                .Include(e => e.Designation)
                .Include(e => e.Level)
                .Where(e => !e.IsDeleted)
                .ToListAsync();

            var empById = employees.ToDictionary(e => e.ID);
            var bdeUsers = await _context.BDEUsers.Where(b => !b.IsDeleted).ToListAsync();
            var bdeById = bdeUsers.ToDictionary(b => b.ID);

            var knownDirectorIds = new HashSet<int>();
            foreach (var b in bdeUsers)
            {
                if (b.DirectorEmployeeId.HasValue && b.DirectorEmployeeId.Value > 0)
                    knownDirectorIds.Add(b.DirectorEmployeeId.Value);
            }
            foreach (var emp in employees)
            {
                var dName = emp.Designation?.DesignationName ?? string.Empty;
                var lName = emp.Level?.LevelName ?? string.Empty;
                if (dName.Contains("Director", StringComparison.OrdinalIgnoreCase) ||
                    lName.Contains("Director", StringComparison.OrdinalIgnoreCase))
                {
                    knownDirectorIds.Add(emp.ID);
                }
            }

            EmployeeModel? FindEmployeeByIdOrName(int? id, string? name)
            {
                if (id.HasValue && id.Value > 0 && empById.TryGetValue(id.Value, out var byId))
                    return byId;
                if (!string.IsNullOrWhiteSpace(name))
                {
                    var target = name.Trim();
                    return employees.FirstOrDefault(e =>
                        GetEmployeeFullName(e).Equals(target, StringComparison.OrdinalIgnoreCase));
                }
                return null;
            }

            EmployeeModel? ResolveBdeEmployee(int? bdeUserId, string? bdeUserName, out int? bdeDirectorEmpId)
            {
                bdeDirectorEmpId = null;
                if (bdeUserId.HasValue && bdeUserId.Value > 0 && bdeById.TryGetValue(bdeUserId.Value, out var bde))
                {
                    if (string.IsNullOrWhiteSpace(bdeUserName) ||
                        bde.Value.Trim().Equals(bdeUserName.Trim(), StringComparison.OrdinalIgnoreCase))
                    {
                        bdeDirectorEmpId = bde.DirectorEmployeeId;
                        if (!string.IsNullOrWhiteSpace(bde.Code))
                        {
                            var byCode = employees.FirstOrDefault(e =>
                                e.EmployeeCode.Trim().Equals(bde.Code.Trim(), StringComparison.OrdinalIgnoreCase));
                            if (byCode != null) return byCode;
                        }
                        var byName = employees.FirstOrDefault(e =>
                            GetEmployeeFullName(e).Equals(bde.Value.Trim(), StringComparison.OrdinalIgnoreCase));
                        if (byName != null) return byName;
                    }
                }
                return FindEmployeeByIdOrName(bdeUserId, bdeUserName);
            }

            EnquiryModel? enquiry = null;
            if (enquiryId.HasValue && enquiryId.Value > 0)
            {
                enquiry = await _context.Enquiries.FirstOrDefaultAsync(e => e.EnquiryId == enquiryId.Value && !e.IsDeleted);
            }

            CompanyModel? company = null;
            if (customerId > 0)
            {
                company = await _context.Companies.FirstOrDefaultAsync(c => c.CompanyId == customerId && !c.IsDeleted);
            }

            EmployeeModel? resolvedDirector = null;
            EmployeeModel? resolvedSalesExec = null;

            if (enquiry != null)
            {
                resolvedSalesExec = ResolveBdeEmployee(enquiry.BDEUserId, enquiry.BDEUserName, out var enqBdeDirId);
                var enqDirector = FindEmployeeByIdOrName(enquiry.SalesManagerId, enquiry.SalesManagerName);

                if (enqDirector != null)
                {
                    resolvedDirector = knownDirectorIds.Contains(enqDirector.ID)
                        ? enqDirector
                        : WalkUpToDirector(enqDirector.ID, empById, knownDirectorIds) ?? enqDirector;
                }
                else if (enqBdeDirId.HasValue && empById.TryGetValue(enqBdeDirId.Value, out var bdeDirEmp))
                {
                    resolvedDirector = bdeDirEmp;
                }
                else if (resolvedSalesExec != null)
                {
                    resolvedDirector = WalkUpToDirector(resolvedSalesExec.ID, empById, knownDirectorIds);
                }
            }

            if (resolvedDirector == null && company != null)
            {
                var compExec = ResolveBdeEmployee(company.BDEUserId, null, out var compBdeDirId);
                resolvedSalesExec ??= compExec;

                var compDirector = FindEmployeeByIdOrName(company.DirectorId, null)
                    ?? FindEmployeeByIdOrName(company.SalesManagerId, null);

                if (compDirector != null)
                {
                    resolvedDirector = knownDirectorIds.Contains(compDirector.ID)
                        ? compDirector
                        : WalkUpToDirector(compDirector.ID, empById, knownDirectorIds) ?? compDirector;
                }
                else if (compBdeDirId.HasValue && empById.TryGetValue(compBdeDirId.Value, out var compBdeDirEmp))
                {
                    resolvedDirector = compBdeDirEmp;
                }
                else if (compExec != null)
                {
                    resolvedDirector = WalkUpToDirector(compExec.ID, empById, knownDirectorIds);
                }
            }

            if (resolvedDirector == null && !string.IsNullOrWhiteSpace(userIdOrEmpId))
            {
                EmployeeModel? actor = null;
                if (int.TryParse(userIdOrEmpId, out var empIdVal))
                {
                    empById.TryGetValue(empIdVal, out actor);
                }
                actor ??= employees.FirstOrDefault(e =>
                    !string.IsNullOrWhiteSpace(e.UserId) &&
                    e.UserId.Equals(userIdOrEmpId, StringComparison.OrdinalIgnoreCase));

                if (actor != null)
                {
                    resolvedSalesExec ??= actor;
                    resolvedDirector = WalkUpToDirector(actor.ID, empById, knownDirectorIds);
                }
            }

            return (resolvedDirector, resolvedSalesExec);
        }

        private async Task<int> ComputeMaxIssuedSequenceAsync(string prefix, int year)
        {
            var pattern = new Regex($"^{Regex.Escape(prefix)}/(\\d+)/{year}$", RegexOptions.IgnoreCase);
            var existingNumbers = await _context.Quotations
                .IgnoreQueryFilters()
                .Where(q => q.QuotationNumber != null && q.QuotationNumber.StartsWith($"{prefix}/"))
                .Select(q => q.QuotationNumber)
                .ToListAsync();

            int maxNum = 0;
            foreach (var num in existingNumbers)
            {
                if (string.IsNullOrWhiteSpace(num)) continue;
                var match = pattern.Match(num.Trim());
                if (match.Success && int.TryParse(match.Groups[1].Value, out int parsed) && parsed > maxNum)
                {
                    maxNum = parsed;
                }
            }
            return maxNum;
        }

        public async Task<QuotationReferencePreviewDto> PreviewQuotationReferenceAsync(
            int customerId,
            int? enquiryId,
            string? userId = null)
        {
            var (director, _) = await ResolveDirectorAndSalesExecAsync(customerId, enquiryId, userId);
            if (director == null)
            {
                throw new ArgumentException("Assigned Director could not be determined for this Customer/Enquiry.");
            }

            string prefix = BuildDirectorPrefix(director);
            int year = DateTime.UtcNow.Year;

            int maxIssued = await ComputeMaxIssuedSequenceAsync(prefix, year);
            int nextSeq = maxIssued + 1;

            return new QuotationReferencePreviewDto
            {
                QuotationNumber = $"{prefix}/{nextSeq:D2}/{year}",
                DirectorId = director.ID,
                DirectorName = GetEmployeeFullName(director),
                Prefix = prefix,
                NextSequence = nextSeq,
                Year = year
            };
        }

        // DTO MAPPING
        private static QuotationDto MapToDto(
            QuotationModel quotation,
            int? directorId = null,
            string? directorName = null,
            int? salesExecId = null,
            string? salesExecName = null)
        {
            return new QuotationDto
            {
                QuotationId = quotation.QuotationId,
                QuotationNumber = quotation.QuotationNumber,
                CustomerId = quotation.CustomerId,
                EnquiryId = quotation.EnquiryId,
                QuotationDate = quotation.QuotationDate,
                RevisionNumber = quotation.RevisionNumber,
                Status = quotation.Status,
                ApprovalStatus = quotation.ApprovalStatus,
                Subtotal = quotation.Subtotal,
                DiscountAmount = quotation.DiscountAmount,
                TaxableAmount = quotation.TaxableAmount,
                TaxAmount = quotation.TaxAmount,
                FreightCharges = quotation.FreightCharges,
                InstallationCharges = quotation.InstallationCharges,
                OtherCharges = quotation.OtherCharges,
                GrandTotal = quotation.GrandTotal,
                DeliveryPeriod = quotation.DeliveryPeriod,
                PaymentTermId = quotation.PaymentTermId,
                Warranty = quotation.Warranty,
                ValidUntil = quotation.ValidUntil,
                TermsAndConditions = quotation.TermsAndConditions,
                Subject = quotation.Subject ?? string.Empty,
                Greeting = !string.IsNullOrWhiteSpace(quotation.Greeting) ? quotation.Greeting : "Dear Sir/Madam,",
                Introduction = !string.IsNullOrWhiteSpace(quotation.Introduction) ? quotation.Introduction : "We take pleasure in submitting our competitive offer for your requirement.",
                IsActive = quotation.IsActive,
                IsDeleted = quotation.IsDeleted,
                DirectorId = directorId,
                DirectorName = directorName,
                SalesExecutiveId = salesExecId,
                SalesExecutiveName = salesExecName
            };
        }

        // GET ALL
        public async Task<IEnumerable<QuotationDto>>
            GetAllQuotationsAsync()
        {
            _logger.LogInformation("Fetching active quotations.");

            var quotations = (await _repository.GetAll())
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.CreatedAt)
                .ToList();

            var enquiries = (await _enquiryRepository.GetAll())
                .Where(e => !e.IsDeleted)
                .ToDictionary(e => e.EnquiryId);
            var companies = (await _companyRepository.GetAll())
                .Where(c => !c.IsDeleted)
                .ToDictionary(c => c.CompanyId);
            var employees = (await _context.Tbl_Employee
                .Include(e => e.Designation)
                .Include(e => e.Level)
                .Where(e => !e.IsDeleted)
                .ToListAsync())
                .ToDictionary(e => e.ID);
            var bdeUsers = (await _bdeUserRepository.GetAll())
                .Where(b => !b.IsDeleted)
                .ToDictionary(b => b.ID);

            var knownDirectorIds = new HashSet<int>();
            foreach (var b in bdeUsers.Values)
            {
                if (b.DirectorEmployeeId.HasValue && b.DirectorEmployeeId.Value > 0)
                    knownDirectorIds.Add(b.DirectorEmployeeId.Value);
            }
            foreach (var emp in employees.Values)
            {
                var dName = emp.Designation?.DesignationName ?? string.Empty;
                var lName = emp.Level?.LevelName ?? string.Empty;
                if (dName.Contains("Director", StringComparison.OrdinalIgnoreCase) ||
                    lName.Contains("Director", StringComparison.OrdinalIgnoreCase))
                {
                    knownDirectorIds.Add(emp.ID);
                }
            }

            EmployeeModel? FindEmp(int? id, string? name)
            {
                if (id.HasValue && id.Value > 0 && employees.TryGetValue(id.Value, out var emp))
                    return emp;
                if (!string.IsNullOrWhiteSpace(name))
                {
                    var t = name.Trim();
                    return employees.Values.FirstOrDefault(e =>
                        GetEmployeeFullName(e).Equals(t, StringComparison.OrdinalIgnoreCase));
                }
                return null;
            }

            var result = new List<QuotationDto>(quotations.Count);
            foreach (var q in quotations)
            {
                EmployeeModel? dir = null;
                EmployeeModel? exec = null;

                if (q.EnquiryId.HasValue && enquiries.TryGetValue(q.EnquiryId.Value, out var enq))
                {
                    if (enq.BDEUserId.HasValue && bdeUsers.TryGetValue(enq.BDEUserId.Value, out var bde))
                    {
                        exec = FindEmp(null, bde.Value);
                        if (bde.DirectorEmployeeId.HasValue && employees.TryGetValue(bde.DirectorEmployeeId.Value, out var bDir))
                            dir = bDir;
                    }
                    exec ??= FindEmp(enq.BDEUserId, enq.BDEUserName);
                    var enqDir = FindEmp(enq.SalesManagerId, enq.SalesManagerName);
                    if (enqDir != null)
                        dir = knownDirectorIds.Contains(enqDir.ID)
                            ? enqDir
                            : WalkUpToDirector(enqDir.ID, employees, knownDirectorIds) ?? enqDir;
                    else if (dir == null && exec != null)
                        dir = WalkUpToDirector(exec.ID, employees, knownDirectorIds);
                }

                if (dir == null && companies.TryGetValue(q.CustomerId, out var comp))
                {
                    if (comp.BDEUserId.HasValue && bdeUsers.TryGetValue(comp.BDEUserId.Value, out var bde))
                    {
                        exec ??= FindEmp(null, bde.Value);
                        if (bde.DirectorEmployeeId.HasValue && employees.TryGetValue(bde.DirectorEmployeeId.Value, out var bDir))
                            dir = bDir;
                    }
                    exec ??= FindEmp(comp.BDEUserId, null);
                    var cDir = FindEmp(comp.DirectorId, null) ?? FindEmp(comp.SalesManagerId, null);
                    if (cDir != null)
                        dir = knownDirectorIds.Contains(cDir.ID)
                            ? cDir
                            : WalkUpToDirector(cDir.ID, employees, knownDirectorIds) ?? cDir;
                    else if (dir == null && exec != null)
                        dir = WalkUpToDirector(exec.ID, employees, knownDirectorIds);
                }

                result.Add(MapToDto(
                    q,
                    dir?.ID,
                    dir != null ? GetEmployeeFullName(dir) : null,
                    exec?.ID,
                    exec != null ? GetEmployeeFullName(exec) : null));
            }

            return result;
        }

        // GET BY ID
        public async Task<QuotationDto?> GetQuotationByIdAsync(int id)
        {
            _logger.LogInformation(
                "Fetching quotation with ID: {QuotationId}", id);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return null;

            var (dir, exec) = await ResolveDirectorAndSalesExecAsync(
                quotation.CustomerId,
                quotation.EnquiryId,
                quotation.CreatedBy);

            return MapToDto(
                quotation,
                dir?.ID,
                dir != null ? GetEmployeeFullName(dir) : null,
                exec?.ID,
                exec != null ? GetEmployeeFullName(exec) : null);
        }

        // CREATE
        public async Task<QuotationDto> CreateQuotationAsync(
            QuotationDto dto,
            string? createdByUserId = null)
        {
            _logger.LogInformation(
                "Creating quotation for Customer ID: {CustomerId}",
                dto.CustomerId);

            var (director, salesExec) = await ResolveDirectorAndSalesExecAsync(
                dto.CustomerId,
                dto.EnquiryId,
                createdByUserId);

            if (director == null)
            {
                throw new ArgumentException(
                    "Assigned Director could not be determined for this Customer/Enquiry. Please assign a Director before creating a quotation.");
            }

            string prefix = BuildDirectorPrefix(director);
            var quotationDate = dto.QuotationDate ?? DateTime.UtcNow;
            int year = quotationDate.Year;
            int sequenceYear = ResetSequenceAnnually ? year : 0;

            QuotationModel quotation;
            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var lockResource = $"QuotationSeq_{prefix}_{sequenceYear}";
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"EXEC sp_getapplock @Resource = {lockResource}, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000");

                int maxIssued = await ComputeMaxIssuedSequenceAsync(prefix, year);
                int nextSeq = maxIssued + 1;

                string quotationNumber = $"{prefix}/{nextSeq:D2}/{year}";

                quotation = new QuotationModel
                {
                    QuotationNumber = quotationNumber,
                    CustomerId = dto.CustomerId,
                    EnquiryId = dto.EnquiryId,
                    QuotationDate = quotationDate,
                    RevisionNumber = 0,
                    Status = "Draft",
                    ApprovalStatus = "NotRequired",

                    Subtotal = dto.Subtotal,
                    DiscountAmount = dto.DiscountAmount,
                    TaxableAmount = dto.TaxableAmount,
                    TaxAmount = dto.TaxAmount,

                    FreightCharges = dto.FreightCharges,
                    InstallationCharges = dto.InstallationCharges,
                    OtherCharges = dto.OtherCharges,
                    GrandTotal = dto.GrandTotal,

                    DeliveryPeriod = dto.DeliveryPeriod,
                    PaymentTermId = dto.PaymentTermId,
                    Warranty = dto.Warranty,
                    ValidUntil = dto.ValidUntil,
                    TermsAndConditions = dto.TermsAndConditions,
                    Subject = dto.Subject ?? string.Empty,
                    Greeting = !string.IsNullOrWhiteSpace(dto.Greeting) ? dto.Greeting : "Dear Sir/Madam,",
                    Introduction = !string.IsNullOrWhiteSpace(dto.Introduction) ? dto.Introduction : "We take pleasure in submitting our competitive offer for your requirement.",
                    CreatedBy = createdByUserId,

                    IsActive = true,
                    IsDeleted = false,
                    CreatedAt = DateTime.UtcNow
                };

                await _context.Quotations.AddAsync(quotation);
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }

            if (quotation.EnquiryId.HasValue && quotation.EnquiryId.Value > 0)
            {
                await NotifyEnquiryConvertedAsync(quotation.EnquiryId.Value);
            }

            await NotifyQuotationCreatedAsync(quotation);

            return MapToDto(
                quotation,
                director.ID,
                GetEmployeeFullName(director),
                salesExec?.ID,
                salesExec != null ? GetEmployeeFullName(salesExec) : null);
        }

        private async Task NotifyQuotationCreatedAsync(QuotationModel quotation)
        {
            try
            {
                int? bdeUserId = null;
                string? bdeUserName = null;

                if (quotation.EnquiryId.HasValue && quotation.EnquiryId.Value > 0)
                {
                    var enquiry = await _enquiryRepository.GetByIdAsync(quotation.EnquiryId.Value);
                    if (enquiry != null && !enquiry.IsDeleted)
                    {
                        bdeUserId = enquiry.BDEUserId;
                        bdeUserName = enquiry.BDEUserName;
                    }
                }

                var company = quotation.CustomerId > 0
                    ? await _companyRepository.GetByIdAsync(quotation.CustomerId)
                    : null;

                if (!bdeUserId.HasValue && company != null && !company.IsDeleted)
                {
                    bdeUserId = company.BDEUserId;
                }

                var salesExecEmpId = await ResolveSalesExecutiveEmployeeIdAsync(bdeUserId, bdeUserName);
                if (!salesExecEmpId.HasValue || salesExecEmpId.Value <= 0)
                    return;

                var companyName = company?.CompanyName ?? company?.CustomerName ?? $"Customer #{quotation.CustomerId}";
                await _notificationHelper.SendNotificationToEmployeeAsync(
                    salesExecEmpId.Value,
                    $"New quotation {quotation.QuotationNumber} for {companyName} has been created.",
                    "Quotation",
                    quotation.QuotationId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send New Quotation Created notification for Quotation {QuotationId}.", quotation.QuotationId);
            }
        }

        private async Task NotifyEnquiryConvertedAsync(int enquiryId)
        {
            try
            {
                var enquiry = await _enquiryRepository.GetByIdAsync(enquiryId);
                if (enquiry == null || enquiry.IsDeleted)
                    return;

                var salesExecEmpId = await ResolveSalesExecutiveEmployeeIdAsync(enquiry.BDEUserId, enquiry.BDEUserName);
                if (!salesExecEmpId.HasValue || salesExecEmpId.Value <= 0)
                    return;

                var existingNotifications = await _notificationRepository.GetAll();
                bool alreadyNotified = existingNotifications.Any(n =>
                    n.EmployeeId == salesExecEmpId.Value &&
                    n.EntityType == "Enquiry" &&
                    n.EntityId == enquiry.EnquiryId &&
                    n.Message.Contains("converted into a quotation", StringComparison.OrdinalIgnoreCase));

                if (alreadyNotified)
                    return;

                await _notificationHelper.SendNotificationToEmployeeAsync(
                    salesExecEmpId.Value,
                    $"Enquiry {enquiry.EnquiryNumber} has been converted into a quotation.",
                    "Enquiry",
                    enquiry.EnquiryId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send Enquiry converted notification for Enquiry {EnquiryId}.", enquiryId);
            }
        }

        private async Task<int?> ResolveSalesExecutiveEmployeeIdAsync(int? bdeUserId, string? bdeUserName)
        {
            var employees = (await _employeeRepository.GetAll()).Where(e => !e.IsDeleted).ToList();

            if (bdeUserId.HasValue && bdeUserId.Value > 0)
            {
                var bdeUsers = (await _bdeUserRepository.GetAll()).Where(b => !b.IsDeleted).ToList();
                var bde = bdeUsers.FirstOrDefault(b => b.ID == bdeUserId.Value);
                if (bde != null && (string.IsNullOrWhiteSpace(bdeUserName) || bde.Value.Trim().Equals(bdeUserName.Trim(), StringComparison.OrdinalIgnoreCase)))
                {
                    var matchedByCode = !string.IsNullOrWhiteSpace(bde.Code)
                        ? employees.FirstOrDefault(e => e.EmployeeCode.Trim().Equals(bde.Code.Trim(), StringComparison.OrdinalIgnoreCase))
                        : null;
                    if (matchedByCode != null) return matchedByCode.ID;

                    var matchedByName = employees.FirstOrDefault(e =>
                        $"{e.FirstName} {e.LastName}".Trim().Equals(bde.Value.Trim(), StringComparison.OrdinalIgnoreCase));
                    if (matchedByName != null) return matchedByName.ID;
                }

                var empById = employees.FirstOrDefault(e => e.ID == bdeUserId.Value);
                if (empById != null) return empById.ID;
            }

            if (!string.IsNullOrWhiteSpace(bdeUserName))
            {
                var empByName = employees.FirstOrDefault(e =>
                    $"{e.FirstName} {e.LastName}".Trim().Equals(bdeUserName.Trim(), StringComparison.OrdinalIgnoreCase));
                if (empByName != null) return empByName.ID;
            }

            return null;
        }

        // UPDATE
        public async Task<bool> UpdateQuotationAsync(
            int id, QuotationDto dto)
        {
            _logger.LogInformation(
                "Updating quotation with ID: {QuotationId}", id);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return false;

            string? oldStatus = quotation.Status;

            // Update status if provided and valid, otherwise preserve current status.
            if (!string.IsNullOrWhiteSpace(dto.Status))
            {
                quotation.Status = await ValidateAndNormalizeStatusAsync(dto.Status);
            }

            quotation.CustomerId = dto.CustomerId;
            quotation.EnquiryId = dto.EnquiryId;

            quotation.Subtotal = dto.Subtotal;
            quotation.DiscountAmount = dto.DiscountAmount;
            quotation.TaxableAmount = dto.TaxableAmount;
            quotation.TaxAmount = dto.TaxAmount;

            quotation.FreightCharges = dto.FreightCharges;
            quotation.InstallationCharges = dto.InstallationCharges;
            quotation.OtherCharges = dto.OtherCharges;
            quotation.GrandTotal = dto.GrandTotal;

            quotation.DeliveryPeriod = dto.DeliveryPeriod;
            quotation.PaymentTermId = dto.PaymentTermId;
            quotation.Warranty = dto.Warranty;
            quotation.ValidUntil = dto.ValidUntil;
            quotation.TermsAndConditions = dto.TermsAndConditions;
            if (dto.Subject != null)
                quotation.Subject = dto.Subject;
            if (dto.Greeting != null)
                quotation.Greeting = dto.Greeting;
            if (dto.Introduction != null)
                quotation.Introduction = dto.Introduction;

            quotation.IsActive = dto.IsActive;
            quotation.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(quotation);

            await SyncQuotationStockOnStatusChangeAsync(quotation, oldStatus, quotation.Status);

            return true;
        }

        // UPDATE STATUS
        public async Task<QuotationDto?> UpdateStatusAsync(
            int id, string status)
        {
            if (string.IsNullOrWhiteSpace(status))
                throw new ArgumentException("Status is required.");

            var normalizedStatus = await ValidateAndNormalizeStatusAsync(status);

            _logger.LogInformation(
                "Updating status of quotation with ID: {QuotationId} to {Status}",
                id, normalizedStatus);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return null;

            string? oldStatus = quotation.Status;
            quotation.Status = normalizedStatus;
            quotation.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(quotation);

            await SyncQuotationStockOnStatusChangeAsync(quotation, oldStatus, normalizedStatus);

            return MapToDto(quotation);
        }

        private static readonly HashSet<string> ValidStatuses =
            new(StringComparer.OrdinalIgnoreCase)
            {
                "Draft",
                "Sent",
                "UnderReview",
                "Approved",
                "Won",
                "Lost",
                "Cancelled",
                "Revised",
                "Expired"
            };

        private async Task<string> ValidateAndNormalizeStatusAsync(string status)
        {
            var trimmed = status.Trim();
            foreach (var valid in ValidStatuses)
            {
                if (valid.Equals(trimmed, StringComparison.OrdinalIgnoreCase))
                    return valid;
            }

            var dbStatuses = await _context.QuotationStatuses
                .Where(s => s.QuotationStatusIsActive && !s.QuotationStatusIsDeleted)
                .Select(s => s.QuotationStatusName)
                .ToListAsync();

            var matchedDb = dbStatuses.FirstOrDefault(s => s.Equals(trimmed, StringComparison.OrdinalIgnoreCase));
            if (matchedDb != null)
            {
                return matchedDb;
            }

            var allowed = ValidStatuses.Union(dbStatuses, StringComparer.OrdinalIgnoreCase);
            throw new ArgumentException(
                $"Invalid status '{status}'. Allowed statuses are: {string.Join(", ", allowed)}.");
        }

        // DELETE - SOFT DELETE
        public async Task<bool> DeleteQuotationAsync(int id)
        {
            _logger.LogInformation(
                "Deleting quotation with ID: {QuotationId}", id);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return false;

            string? statusBeforeDelete = quotation.Status;
            quotation.IsDeleted = true;
            quotation.IsActive = false;
            quotation.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(quotation);

            if (!IsReleasedQuotationStatus(statusBeforeDelete))
            {
                await SyncQuotationStockOnStatusChangeAsync(quotation, statusBeforeDelete, "Cancelled");
            }

            return true;
        }
    }
}
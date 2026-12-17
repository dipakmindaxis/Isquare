
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.Core.Repository;
using CompanyPlatform.CRM.DTO.Enquiry;
using CompanyPlatform.CRM.Services.Enquiry;

using CompanyModel = CompanyPlatform.Core.Models.CRM.Company;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using BDEUserModel = CompanyPlatform.Core.Models.CRM.BDEUser;
using PaymentTermModel = CompanyPlatform.Core.Models.CRM.PaymentTerm.PaymentTerm;
using CompanyPlatform.Core.Models;
using CompanyPlatform.CRM.Services.Notification;
namespace CompanyPlatform.CRM.Services.Enquiry
{
    public class EnquiryService : IEnquiryService
    {
        private readonly IRepositories<Core.Models.CRM.Enquiry> _enquiryRepository;
        private readonly IRepositories<CompanyModel> _companyRepository;
        private readonly IRepositories<EnquiryType> _typeRepository;
        private readonly IRepositories<EnquirySource> _sourceRepository;
        private readonly IRepositories<EnquiryStatus> _statusRepository;
        private readonly IRepositories<EnquiryStage> _stageRepository;
        private readonly IRepositories<EnquiryPriority> _priorityRepository;
        private readonly IRepositories<ProductCategory> _categoryRepository;
        private readonly IRepositories<UnitOfMeasure> _uomRepository;
        private readonly IRepositories<PlaceOfSupply> _posRepository;
        private readonly IRepositories<Currency> _currencyRepository;
        private readonly IRepositories<SalesTerritory> _territoryRepository;
        //private readonly IRepositories<ActivityTypeModel> _activityTypeRepository;
        private readonly IRepositories<LostReason> _lostReasonRepository;
        private readonly IRepositories<Department> _departmentRepository;
        private readonly IRepositories<PaymentTermModel> _paymentTermRepository;
        private readonly IRepositories<EmployeeModel> _employeeRepository;
        private readonly IRepositories<BDEUserModel> _bdeUserRepository;
        private readonly INotificationHelper _notificationHelper;
        private readonly ILogger<EnquiryService> _logger;
        private static readonly SemaphoreSlim _codeLock = new(1, 1);

        public EnquiryService(
            IRepositories<Core.Models.CRM.Enquiry> enquiryRepository,
            IRepositories<CompanyModel> companyRepository,
            IRepositories<EnquiryType> typeRepository,
            IRepositories<EnquirySource> sourceRepository,
            IRepositories<EnquiryStatus> statusRepository,
            IRepositories<EnquiryStage> stageRepository,
            IRepositories<EnquiryPriority> priorityRepository,
            IRepositories<ProductCategory> categoryRepository,
            IRepositories<UnitOfMeasure> uomRepository,
            IRepositories<PlaceOfSupply> posRepository,
            IRepositories<Currency> currencyRepository,
            IRepositories<SalesTerritory> territoryRepository,
            //IRepositories<ActivityTypeModel> activityTypeRepository,
            IRepositories<LostReason> lostReasonRepository,
            IRepositories<Department> departmentRepository,
            IRepositories<PaymentTermModel> paymentTermRepository,
            IRepositories<EmployeeModel> employeeRepository,
            IRepositories<BDEUserModel> bdeUserRepository,
            INotificationHelper notificationHelper,
            ILogger<EnquiryService> logger)
        {
            _enquiryRepository = enquiryRepository;
            _companyRepository = companyRepository;
            _typeRepository = typeRepository;
            _sourceRepository = sourceRepository;
            _statusRepository = statusRepository;
            _stageRepository = stageRepository;
            _priorityRepository = priorityRepository;
            _categoryRepository = categoryRepository;
            _uomRepository = uomRepository;
            _posRepository = posRepository;
            _currencyRepository = currencyRepository;
            _territoryRepository = territoryRepository;
           // _activityTypeRepository = activityTypeRepository;
            _lostReasonRepository = lostReasonRepository;
            _departmentRepository = departmentRepository;
            _paymentTermRepository = paymentTermRepository;
            _employeeRepository = employeeRepository;
            _bdeUserRepository = bdeUserRepository;
            _notificationHelper = notificationHelper;
            _logger = logger;
        }

        public async Task<string> GetNextEnquiryNumberAsync()
        {
            await _codeLock.WaitAsync();
            try
            {
                return await GenerateNextEnquiryCodeInternalAsync();
            }
            finally
            {
                _codeLock.Release();
            }
        }

        private async Task<string> GenerateNextEnquiryCodeInternalAsync()
        {
            var enquiries = (await _enquiryRepository.GetAll()).ToList();
            int maxNumber = 0;
            var existingCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var e in enquiries)
            {
                if (string.IsNullOrWhiteSpace(e.EnquiryNumber)) continue;
                var code = e.EnquiryNumber.Trim();
                existingCodes.Add(code);

                var match = Regex.Match(code, @"^ENQ-?(\d+)$", RegexOptions.IgnoreCase);
                if (match.Success && int.TryParse(match.Groups[1].Value, out int numVal))
                {
                    if (numVal > maxNumber) maxNumber = numVal;
                }
            }

            int nextNum = maxNumber + 1;
            string candidateCode = $"ENQ-{nextNum:D4}";
            while (existingCodes.Contains(candidateCode))
            {
                nextNum++;
                candidateCode = $"ENQ-{nextNum:D4}";
            }

            return candidateCode;
        }

        public async Task<IEnumerable<EnquiryDto>> GetAllEnquiriesAsync()
        {
            _logger.LogInformation("Fetching all active enquiries.");
            var items = (await _enquiryRepository.GetAll()).Where(e => !e.IsDeleted).ToList();
            return await MapEnquiriesToDtoAsync(items);
        }

        public async Task<EnquiryDto?> GetEnquiryByIdAsync(int id)
        {
            var item = await _enquiryRepository.GetByIdAsync(id);
            if (item == null || item.IsDeleted) return null;

            var list = await MapEnquiriesToDtoAsync(new List<Core.Models.CRM.Enquiry> { item });
            return list.FirstOrDefault();
        }

        public async Task<EnquiryDto> CreateEnquiryAsync(EnquiryCreateDto dto)
        {
            await _codeLock.WaitAsync();
            try
            {
                // Business rule: Lost Reason is mandatory when Status is "Lost"
                var status = await _statusRepository.GetByIdAsync(dto.EnquiryStatusId);
                if (status != null && status.EnquiryStatusName.Equals("Lost", StringComparison.OrdinalIgnoreCase))
                {
                    if (!dto.LostReasonId.HasValue || dto.LostReasonId <= 0)
                    {
                        throw new InvalidOperationException("Lost Reason is mandatory when Status is 'Lost'.");
                    }
                }

                string enqNumber = string.IsNullOrWhiteSpace(dto.EnquiryNumber)
                    ? await GenerateNextEnquiryCodeInternalAsync()
                    : dto.EnquiryNumber.Trim();

                var entity = new Core.Models.CRM.Enquiry
                {
                    EnquiryNumber = enqNumber,
                    EnquiryDate = dto.EnquiryDate,
                    EnquiryTypeId = dto.EnquiryTypeId,
                    EnquirySourceId = dto.EnquirySourceId,
                    CustomerId = dto.CustomerId,
                    ContactId = dto.ContactId,
                    ContactName = dto.ContactName,
                    DepartmentName = dto.DepartmentName,
                    Designation = dto.Designation,
                    ContactMobile = dto.ContactMobile,
                    ContactEmail = dto.ContactEmail,
                    ProductCategoryId = dto.ProductCategoryId,
                    RequirementSubject = dto.RequirementSubject,
                    CustomerRequirement = dto.CustomerRequirement,
                    RequiredQuantity = dto.RequiredQuantity,
                    UnitOfMeasureId = dto.UnitOfMeasureId,
                    DeliveryTimeline = dto.DeliveryTimeline,
                    PlaceOfSupplyId = dto.PlaceOfSupplyId,
                    TechnicalSpecificationNotes = dto.TechnicalSpecificationNotes,
                    ExpectedOrderValue = dto.ExpectedOrderValue,
                    CurrencyId = dto.CurrencyId,
                    CustomerBudget = dto.CustomerBudget,
                    ExpectedClosingDate = dto.ExpectedClosingDate,
                    ProbabilityPercentage = dto.ProbabilityPercentage,
                    PaymentTermId = dto.PaymentTermId,
                    CustomerCreditLimit = dto.CustomerCreditLimit,
                    EstimatedTaxPercent = dto.EstimatedTaxPercent,
                    EnquiryStatusId = dto.EnquiryStatusId,
                    EnquiryStageId = dto.EnquiryStageId,
                    EnquiryPriorityId = dto.EnquiryPriorityId,
                    SalesManagerId = dto.SalesManagerId,
                    SalesManagerName = dto.SalesManagerName,
                    BDEUserId = dto.BDEUserId,
                    BDEUserName = dto.BDEUserName,
                    DepartmentId = dto.DepartmentId,
                    SalesTerritoryId = dto.SalesTerritoryId,
                    NextFollowUpDate = dto.NextFollowUpDate,
                    ActivityTypeId = dto.ActivityTypeId,
                    NextAction = dto.NextAction,
                    Reminder = dto.Reminder,
                    ActivityDiscussionNotes = dto.ActivityDiscussionNotes,
                    LostReasonId = dto.LostReasonId,
                    OutcomeInternalRemarks = dto.OutcomeInternalRemarks,
                    DocumentReference = dto.DocumentReference,
                    DocumentName = dto.DocumentName,
                    DocumentFilePath = dto.DocumentFilePath,
                    TermsAndConditions = dto.TermsAndConditions,
                    IsActive = true,
                    IsDeleted = false,
                    CreatedBy = dto.CreatedBy ?? 1,
                    CreatedDate = DateTime.UtcNow
                };

                await _enquiryRepository.Create(entity);

                // Notify Assigned Sales Executive on new enquiry creation
                await NotifyEnquiryCreatedAsync(entity);

                var createdDto = await GetEnquiryByIdAsync(entity.EnquiryId);
                return createdDto!;
            }
            finally
            {
                _codeLock.Release();
            }
        }

        public async Task<bool> UpdateEnquiryAsync(int id, EnquiryUpdateDto dto)
        {
            var entity = await _enquiryRepository.GetByIdAsync(id);
            if (entity == null || entity.IsDeleted) return false;

            // Business rule: Lost Reason is mandatory when Status is "Lost"
            var status = await _statusRepository.GetByIdAsync(dto.EnquiryStatusId);
            if (status != null && status.EnquiryStatusName.Equals("Lost", StringComparison.OrdinalIgnoreCase))
            {
                if (!dto.LostReasonId.HasValue || dto.LostReasonId <= 0)
                {
                    throw new InvalidOperationException("Lost Reason is mandatory when Status is 'Lost'.");
                }
            }

            // Capture previous values before mutation for notification comparison
            int? oldBdeUserId = entity.BDEUserId;
            string? oldBdeUserName = entity.BDEUserName;
            int? oldSalesManagerId = entity.SalesManagerId;
            string? oldSalesManagerName = entity.SalesManagerName;
            int oldPriorityId = entity.EnquiryPriorityId;
            int oldStatusId = entity.EnquiryStatusId;

            entity.EnquiryDate = dto.EnquiryDate;
            entity.EnquiryTypeId = dto.EnquiryTypeId;
            entity.EnquirySourceId = dto.EnquirySourceId;
            entity.CustomerId = dto.CustomerId;
            entity.ContactId = dto.ContactId;
            entity.ContactName = dto.ContactName;
            entity.DepartmentName = dto.DepartmentName;
            entity.Designation = dto.Designation;
            entity.ContactMobile = dto.ContactMobile;
            entity.ContactEmail = dto.ContactEmail;
            entity.ProductCategoryId = dto.ProductCategoryId;
            entity.RequirementSubject = dto.RequirementSubject;
            entity.CustomerRequirement = dto.CustomerRequirement;
            entity.RequiredQuantity = dto.RequiredQuantity;
            entity.UnitOfMeasureId = dto.UnitOfMeasureId;
            entity.DeliveryTimeline = dto.DeliveryTimeline;
            entity.PlaceOfSupplyId = dto.PlaceOfSupplyId;
            entity.TechnicalSpecificationNotes = dto.TechnicalSpecificationNotes;
            entity.ExpectedOrderValue = dto.ExpectedOrderValue;
            entity.CurrencyId = dto.CurrencyId;
            entity.CustomerBudget = dto.CustomerBudget;
            entity.ExpectedClosingDate = dto.ExpectedClosingDate;
            entity.ProbabilityPercentage = dto.ProbabilityPercentage;
            entity.PaymentTermId = dto.PaymentTermId;
            entity.CustomerCreditLimit = dto.CustomerCreditLimit;
            entity.EstimatedTaxPercent = dto.EstimatedTaxPercent;
            entity.EnquiryStatusId = dto.EnquiryStatusId;
            entity.EnquiryStageId = dto.EnquiryStageId;
            entity.EnquiryPriorityId = dto.EnquiryPriorityId;
            entity.SalesManagerId = dto.SalesManagerId;
            entity.SalesManagerName = dto.SalesManagerName;
            entity.BDEUserId = dto.BDEUserId;
            entity.BDEUserName = dto.BDEUserName;
            entity.DepartmentId = dto.DepartmentId;
            entity.SalesTerritoryId = dto.SalesTerritoryId;
            entity.NextFollowUpDate = dto.NextFollowUpDate;
            entity.ActivityTypeId = dto.ActivityTypeId;
            entity.NextAction = dto.NextAction;
            entity.Reminder = dto.Reminder;
            entity.ActivityDiscussionNotes = dto.ActivityDiscussionNotes;
            entity.LostReasonId = dto.LostReasonId;
            entity.OutcomeInternalRemarks = dto.OutcomeInternalRemarks;
            entity.DocumentReference = dto.DocumentReference;
            entity.DocumentName = dto.DocumentName;
            if (!string.IsNullOrWhiteSpace(dto.DocumentFilePath))
                entity.DocumentFilePath = dto.DocumentFilePath;
            entity.TermsAndConditions = dto.TermsAndConditions;
            entity.UpdatedBy = dto.UpdatedBy ?? 1;
            entity.UpdatedDate = DateTime.UtcNow;

            await _enquiryRepository.Update(entity);

            await NotifyEnquiryUpdatedAsync(
                entity,
                oldBdeUserId,
                oldBdeUserName,
                oldSalesManagerId,
                oldSalesManagerName,
                oldPriorityId,
                oldStatusId,
                status?.EnquiryStatusName);

            return true;
        }

        public async Task<bool> DeleteEnquiryAsync(int id)
        {
            var entity = await _enquiryRepository.GetByIdAsync(id);
            if (entity == null) return false;

            entity.IsDeleted = true;
            entity.UpdatedDate = DateTime.UtcNow;
            await _enquiryRepository.Update(entity);
            return true;
        }

        private async Task<List<EnquiryDto>> MapEnquiriesToDtoAsync(List<Core.Models.CRM.Enquiry> enquiries)
        {
            var companies = (await _companyRepository.GetAll()).ToDictionary(c => c.CompanyId);
            var types = (await _typeRepository.GetAll()).ToDictionary(t => t.EnquiryTypeId);
            var sources = (await _sourceRepository.GetAll()).ToDictionary(s => s.EnquirySourceId);
            var statuses = (await _statusRepository.GetAll()).ToDictionary(s => s.EnquiryStatusId);
            var stages = (await _stageRepository.GetAll()).ToDictionary(s => s.EnquiryStageId);
            var priorities = (await _priorityRepository.GetAll()).ToDictionary(p => p.EnquiryPriorityId);
            var categories = (await _categoryRepository.GetAll()).ToDictionary(c => c.ProductCategoryId);
            var uoms = (await _uomRepository.GetAll()).ToDictionary(u => u.UnitOfMeasureId);
            var poss = (await _posRepository.GetAll()).ToDictionary(p => p.PlaceOfSupplyId);
            var currencies = (await _currencyRepository.GetAll()).ToDictionary(c => c.CurrencyId);
            var territories = (await _territoryRepository.GetAll()).ToDictionary(t => t.SalesTerritoryId);
            var departments = (await _departmentRepository.GetAll()).ToDictionary(d => d.ID);
           // var actTypes = (await _activityTypeRepository.GetAll()).ToDictionary(a => a.ID);
            var lostReasons = (await _lostReasonRepository.GetAll()).ToDictionary(l => l.LostReasonId);
            var paymentTerms = (await _paymentTermRepository.GetAll()).ToDictionary(p => p.PaymentTermId);
            var employeesList = (await _employeeRepository.GetAll()).Where(e => !e.IsDeleted).ToList();
            var empById = employeesList.ToDictionary(e => e.ID);
            var bdeUsers = (await _bdeUserRepository.GetAll()).Where(b => !b.IsDeleted).ToList();
            var bdeById = bdeUsers.ToDictionary(b => b.ID);

            static string GetEmpFullName(EmployeeModel emp) =>
                string.Join(" ", new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                    .Where(s => !string.IsNullOrWhiteSpace(s))).Trim();

            var knownDirectorIds = new HashSet<int>();
            foreach (var b in bdeUsers)
            {
                if (b.DirectorEmployeeId.HasValue && b.DirectorEmployeeId.Value > 0)
                    knownDirectorIds.Add(b.DirectorEmployeeId.Value);
            }
            foreach (var compItem in companies.Values)
            {
                if (compItem.DirectorId.HasValue && compItem.DirectorId.Value > 0)
                    knownDirectorIds.Add(compItem.DirectorId.Value);
            }
            foreach (var emp in employeesList)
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
                if (id.HasValue && id.Value > 0 && empById.TryGetValue(id.Value, out var byId))
                    return byId;
                if (!string.IsNullOrWhiteSpace(name))
                {
                    var target = name.Trim();
                    return employeesList.FirstOrDefault(emp =>
                        GetEmpFullName(emp).Equals(target, StringComparison.OrdinalIgnoreCase));
                }
                return null;
            }

            EmployeeModel? WalkUpToDirector(int startEmpId)
            {
                var visited = new HashSet<int>();
                int? currentId = startEmpId;
                EmployeeModel? lastSeen = null;

                for (int depth = 0; depth < 10 && currentId.HasValue && currentId.Value > 0; depth++)
                {
                    if (!visited.Add(currentId.Value))
                        break;
                    if (!empById.TryGetValue(currentId.Value, out var emp))
                        break;

                    lastSeen = emp;
                    var dName = emp.Designation?.DesignationName ?? string.Empty;
                    var lName = emp.Level?.LevelName ?? string.Empty;
                    if (knownDirectorIds.Contains(emp.ID) ||
                        dName.Contains("Director", StringComparison.OrdinalIgnoreCase) ||
                        lName.Contains("Director", StringComparison.OrdinalIgnoreCase))
                    {
                        return emp;
                    }

                    currentId = emp.ReportingTo;
                }

                return lastSeen != null && (!lastSeen.ReportingTo.HasValue || lastSeen.ReportingTo.Value <= 0)
                    ? lastSeen
                    : null;
            }

            return enquiries.Select(e =>
            {
                companies.TryGetValue(e.CustomerId, out var comp);
                types.TryGetValue(e.EnquiryTypeId, out var typ);
                sources.TryGetValue(e.EnquirySourceId, out var src);
                statuses.TryGetValue(e.EnquiryStatusId, out var st);
                stages.TryGetValue(e.EnquiryStageId, out var stg);
                priorities.TryGetValue(e.EnquiryPriorityId, out var pri);
                categories.TryGetValue(e.ProductCategoryId, out var cat);
                uoms.TryGetValue(e.UnitOfMeasureId ?? 0, out var uom);
                poss.TryGetValue(e.PlaceOfSupplyId ?? 0, out var pos);
                currencies.TryGetValue(e.CurrencyId ?? 0, out var cur);
                territories.TryGetValue(e.SalesTerritoryId ?? 0, out var ter);
                departments.TryGetValue(e.DepartmentId ?? 0, out var dep);
               // actTypes.TryGetValue(e.ActivityTypeId ?? 0, out var act);
                lostReasons.TryGetValue(e.LostReasonId ?? 0, out var lr);
                paymentTerms.TryGetValue(e.PaymentTermId ?? 0, out var pt);

                EmployeeModel? resolvedDir = null;
                EmployeeModel? resolvedExec = null;

                if (e.BDEUserId.HasValue && bdeById.TryGetValue(e.BDEUserId.Value, out var enqBde))
                {
                    resolvedExec = FindEmp(null, enqBde.Value);
                    if (enqBde.DirectorEmployeeId.HasValue && empById.TryGetValue(enqBde.DirectorEmployeeId.Value, out var bDir))
                        resolvedDir = bDir;
                }
                resolvedExec ??= FindEmp(e.BDEUserId, e.BDEUserName);

                var enqMgr = FindEmp(e.SalesManagerId, e.SalesManagerName);
                if (enqMgr != null)
                {
                    resolvedDir = knownDirectorIds.Contains(enqMgr.ID)
                        ? enqMgr
                        : WalkUpToDirector(enqMgr.ID) ?? resolvedDir ?? enqMgr;
                }
                else if (resolvedDir == null && resolvedExec != null)
                {
                    resolvedDir = WalkUpToDirector(resolvedExec.ID);
                }

                if (resolvedDir == null && comp != null)
                {
                    if (comp.BDEUserId.HasValue && bdeById.TryGetValue(comp.BDEUserId.Value, out var compBde))
                    {
                        resolvedExec ??= FindEmp(null, compBde.Value);
                        if (compBde.DirectorEmployeeId.HasValue && empById.TryGetValue(compBde.DirectorEmployeeId.Value, out var cbDir))
                            resolvedDir = cbDir;
                    }
                    resolvedExec ??= FindEmp(comp.BDEUserId, null);

                    var compDir = FindEmp(comp.DirectorId, null) ?? FindEmp(comp.SalesManagerId, null);
                    if (compDir != null)
                    {
                        resolvedDir = knownDirectorIds.Contains(compDir.ID)
                            ? compDir
                            : WalkUpToDirector(compDir.ID) ?? resolvedDir ?? compDir;
                    }
                    else if (resolvedDir == null && resolvedExec != null)
                    {
                        resolvedDir = WalkUpToDirector(resolvedExec.ID);
                    }
                }

                return new EnquiryDto
                {
                    EnquiryId = e.EnquiryId,
                    EnquiryNumber = e.EnquiryNumber,
                    EnquiryDate = e.EnquiryDate,
                    EnquiryTypeId = e.EnquiryTypeId,
                    EnquiryTypeName = typ?.EnquiryTypeName,
                    EnquirySourceId = e.EnquirySourceId,
                    EnquirySourceName = src?.EnquirySourceName,
                    CustomerId = e.CustomerId,
                    CustomerName = comp?.CompanyName ?? comp?.CustomerName,
                    CustomerCode = comp?.CompanyCode,
                    ContactId = e.ContactId,
                    ContactName = e.ContactName,
                    DepartmentName = e.DepartmentName,
                    Designation = e.Designation,
                    ContactMobile = e.ContactMobile,
                    ContactEmail = e.ContactEmail,
                    ProductCategoryId = e.ProductCategoryId,
                    ProductCategoryName = cat?.ProductCategoryName,
                    RequirementSubject = e.RequirementSubject,
                    CustomerRequirement = e.CustomerRequirement,
                    RequiredQuantity = e.RequiredQuantity,
                    UnitOfMeasureId = e.UnitOfMeasureId,
                    UnitOfMeasureName = uom?.UnitOfMeasureName,
                    DeliveryTimeline = e.DeliveryTimeline,
                    PlaceOfSupplyId = e.PlaceOfSupplyId,
                    PlaceOfSupplyName = pos?.PlaceOfSupplyName,
                    TechnicalSpecificationNotes = e.TechnicalSpecificationNotes,
                    ExpectedOrderValue = e.ExpectedOrderValue,
                    CurrencyId = e.CurrencyId,
                    CurrencyCode = cur?.CurrencyCode,
                    CustomerBudget = e.CustomerBudget,
                    ExpectedClosingDate = e.ExpectedClosingDate,
                    ProbabilityPercentage = e.ProbabilityPercentage,
                    PaymentTermId = e.PaymentTermId,
                    PaymentTermName = pt?.PaymentTermName,
                    CustomerCreditLimit = e.CustomerCreditLimit,
                    EstimatedTaxPercent = e.EstimatedTaxPercent,
                    EnquiryStatusId = e.EnquiryStatusId,
                    EnquiryStatusName = st?.EnquiryStatusName,
                    EnquiryStageId = e.EnquiryStageId,
                    EnquiryStageName = stg?.EnquiryStageName,
                    EnquiryPriorityId = e.EnquiryPriorityId,
                    EnquiryPriorityName = pri?.EnquiryPriorityName,
                    SalesManagerId = e.SalesManagerId,
                    SalesManagerName = e.SalesManagerName,
                    DirectorId = resolvedDir?.ID,
                    DirectorName = resolvedDir != null ? GetEmpFullName(resolvedDir) : null,
                    BDEUserId = e.BDEUserId,
                    BDEUserName = e.BDEUserName,
                    DepartmentId = e.DepartmentId,
                    DepartmentMasterName = dep?.DepartmentName,
                    SalesTerritoryId = e.SalesTerritoryId,
                    SalesTerritoryName = ter?.SalesTerritoryName,
                    NextFollowUpDate = e.NextFollowUpDate,
                    ActivityTypeId = e.ActivityTypeId,
                   // ActivityTypeName = act?.ActivityName,
                    NextAction = e.NextAction,
                    Reminder = e.Reminder,
                    ActivityDiscussionNotes = e.ActivityDiscussionNotes,
                    LostReasonId = e.LostReasonId,
                    LostReasonName = lr?.LostReasonName,
                    OutcomeInternalRemarks = e.OutcomeInternalRemarks,
                    DocumentReference = e.DocumentReference,
                    DocumentName = e.DocumentName,
                    DocumentFilePath = e.DocumentFilePath,
                    TermsAndConditions = e.TermsAndConditions,
                    IsActive = e.IsActive,
                    CreatedDate = e.CreatedDate
                };
            }).ToList();
        }

        private async Task NotifyEnquiryCreatedAsync(Core.Models.CRM.Enquiry entity)
        {
            try
            {
                var salesExecEmpId = await ResolveEmployeeIdAsync(entity.BDEUserId, entity.BDEUserName, checkBdeUserTable: true);
                if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                {
                    var companyName = await ResolveCompanyNameAsync(entity.CustomerId);
                    await SendEnquiryNotificationSafeAsync(
                        salesExecEmpId.Value,
                        $"Enquiry {entity.EnquiryNumber} for {companyName} has been assigned to you.",
                        entity.EnquiryId);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to process creation notification for Enquiry {EnquiryId}.", entity.EnquiryId);
            }
        }

        private async Task NotifyEnquiryUpdatedAsync(
            Core.Models.CRM.Enquiry entity,
            int? oldBdeUserId,
            string? oldBdeUserName,
            int? oldSalesManagerId,
            string? oldSalesManagerName,
            int oldPriorityId,
            int oldStatusId,
            string? newStatusName)
        {
            try
            {
                var companyName = await ResolveCompanyNameAsync(entity.CustomerId);
                var oldSalesExecEmpId = await ResolveEmployeeIdAsync(oldBdeUserId, oldBdeUserName, checkBdeUserTable: true);
                var newSalesExecEmpId = await ResolveEmployeeIdAsync(entity.BDEUserId, entity.BDEUserName, checkBdeUserTable: true);
                var oldDirectorEmpId = await ResolveEmployeeIdAsync(oldSalesManagerId, oldSalesManagerName, checkBdeUserTable: false);
                var newDirectorEmpId = await ResolveEmployeeIdAsync(entity.SalesManagerId, entity.SalesManagerName, checkBdeUserTable: false);

                // 1. Sales Executive Assigned / Reassigned
                if (oldSalesExecEmpId != newSalesExecEmpId)
                {
                    if (newSalesExecEmpId.HasValue && newSalesExecEmpId.Value > 0)
                    {
                        var message = oldSalesExecEmpId.HasValue && oldSalesExecEmpId.Value > 0
                            ? $"Enquiry {entity.EnquiryNumber} for {companyName} has been reassigned to you."
                            : $"Enquiry {entity.EnquiryNumber} for {companyName} has been assigned to you.";

                        await SendEnquiryNotificationSafeAsync(newSalesExecEmpId.Value, message, entity.EnquiryId);
                    }

                    if (oldSalesExecEmpId.HasValue && oldSalesExecEmpId.Value > 0)
                    {
                        var newExecName = await ResolveEmployeeDisplayNameAsync(newSalesExecEmpId, entity.BDEUserName);
                        var prevMessage = !string.IsNullOrWhiteSpace(newExecName)
                            ? $"Enquiry {entity.EnquiryNumber} for {companyName} has been reassigned to {newExecName}."
                            : $"Enquiry {entity.EnquiryNumber} for {companyName} is no longer assigned to you.";

                        await SendEnquiryNotificationSafeAsync(oldSalesExecEmpId.Value, prevMessage, entity.EnquiryId);
                    }
                }

                // 2. Director Changed
                if (oldDirectorEmpId != newDirectorEmpId && newDirectorEmpId.HasValue && newDirectorEmpId.Value > 0)
                {
                    await SendEnquiryNotificationSafeAsync(
                        newDirectorEmpId.Value,
                        $"You have been assigned as Director for Enquiry {entity.EnquiryNumber} ({companyName}).",
                        entity.EnquiryId);
                }

                // 3. Priority Changed
                if (oldPriorityId != entity.EnquiryPriorityId && newSalesExecEmpId.HasValue && newSalesExecEmpId.Value > 0)
                {
                    var priority = await _priorityRepository.GetByIdAsync(entity.EnquiryPriorityId);
                    var priorityName = priority?.EnquiryPriorityName ?? "Updated";
                    await SendEnquiryNotificationSafeAsync(
                        newSalesExecEmpId.Value,
                        $"Priority for Enquiry {entity.EnquiryNumber} ({companyName}) has been changed to {priorityName}.",
                        entity.EnquiryId);
                }

                // 4. Status Changed / Completed / Lost
                if (oldStatusId != entity.EnquiryStatusId)
                {
                    var resolvedStatusName = newStatusName;
                    if (string.IsNullOrWhiteSpace(resolvedStatusName))
                    {
                        var st = await _statusRepository.GetByIdAsync(entity.EnquiryStatusId);
                        resolvedStatusName = st?.EnquiryStatusName ?? "Updated";
                    }

                    bool isCompleted = IsCompletedEnquiryStatus(resolvedStatusName);
                    bool isLost = IsLostEnquiryStatus(resolvedStatusName);

                    if ((isCompleted || isLost) && newDirectorEmpId.HasValue && newDirectorEmpId.Value > 0)
                    {
                        var outcomeMsg = isLost
                            ? $"Enquiry {entity.EnquiryNumber} for {companyName} has been marked as Lost."
                            : $"Enquiry {entity.EnquiryNumber} for {companyName} has been marked as {resolvedStatusName}.";

                        await SendEnquiryNotificationSafeAsync(newDirectorEmpId.Value, outcomeMsg, entity.EnquiryId);
                    }

                    bool directorAlreadyNotifiedSameUser =
                        (isCompleted || isLost) &&
                        newDirectorEmpId.HasValue &&
                        newSalesExecEmpId.HasValue &&
                        newDirectorEmpId.Value == newSalesExecEmpId.Value;

                    if (!directorAlreadyNotifiedSameUser && newSalesExecEmpId.HasValue && newSalesExecEmpId.Value > 0)
                    {
                        await SendEnquiryNotificationSafeAsync(
                            newSalesExecEmpId.Value,
                            $"Status for Enquiry {entity.EnquiryNumber} ({companyName}) has been changed to {resolvedStatusName}.",
                            entity.EnquiryId);
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to process update notifications for Enquiry {EnquiryId}.", entity.EnquiryId);
            }
        }

        private async Task<int?> ResolveEmployeeIdAsync(int? candidateId, string? candidateName, bool checkBdeUserTable)
        {
            var employees = (await _employeeRepository.GetAll()).Where(e => !e.IsDeleted).ToList();

            if (checkBdeUserTable && candidateId.HasValue && candidateId.Value > 0)
            {
                var bdeUsers = (await _bdeUserRepository.GetAll()).Where(b => !b.IsDeleted).ToList();
                var bde = bdeUsers.FirstOrDefault(b => b.ID == candidateId.Value);
                if (bde != null && (string.IsNullOrWhiteSpace(candidateName) || bde.Value.Trim().Equals(candidateName.Trim(), StringComparison.OrdinalIgnoreCase)))
                {
                    var matchedByCode = !string.IsNullOrWhiteSpace(bde.Code)
                        ? employees.FirstOrDefault(e => e.EmployeeCode.Trim().Equals(bde.Code.Trim(), StringComparison.OrdinalIgnoreCase))
                        : null;
                    if (matchedByCode != null) return matchedByCode.ID;

                    var matchedByBdeName = employees.FirstOrDefault(e =>
                        $"{e.FirstName} {e.LastName}".Trim().Equals(bde.Value.Trim(), StringComparison.OrdinalIgnoreCase));
                    if (matchedByBdeName != null) return matchedByBdeName.ID;
                }
            }

            if (candidateId.HasValue && candidateId.Value > 0)
            {
                var empById = employees.FirstOrDefault(e => e.ID == candidateId.Value);
                if (empById != null) return empById.ID;
            }

            if (!string.IsNullOrWhiteSpace(candidateName))
            {
                var empByName = employees.FirstOrDefault(e =>
                    $"{e.FirstName} {e.LastName}".Trim().Equals(candidateName.Trim(), StringComparison.OrdinalIgnoreCase));
                if (empByName != null) return empByName.ID;
            }

            return null;
        }

        private async Task<string> ResolveCompanyNameAsync(int customerId)
        {
            var company = await _companyRepository.GetByIdAsync(customerId);
            return company?.CompanyName ?? company?.CustomerName ?? $"Customer #{customerId}";
        }

        private async Task<string> ResolveEmployeeDisplayNameAsync(int? employeeId, string? fallbackName)
        {
            if (employeeId.HasValue && employeeId.Value > 0)
            {
                var emp = await _employeeRepository.GetByIdAsync(employeeId.Value);
                if (emp != null && !emp.IsDeleted)
                {
                    var fullName = $"{emp.FirstName} {emp.LastName}".Trim();
                    if (!string.IsNullOrWhiteSpace(fullName)) return fullName;
                }
            }
            return fallbackName?.Trim() ?? string.Empty;
        }

        private static bool IsCompletedEnquiryStatus(string? statusName)
        {
            if (string.IsNullOrWhiteSpace(statusName)) return false;
            var normalized = statusName.Trim().ToLowerInvariant();
            return normalized.Contains("completed") ||
                   normalized.Contains("won") ||
                   normalized.Contains("closed") ||
                   normalized.Contains("converted");
        }

        private static bool IsLostEnquiryStatus(string? statusName)
        {
            if (string.IsNullOrWhiteSpace(statusName)) return false;
            return statusName.Trim().ToLowerInvariant().Contains("lost");
        }

        private async Task SendEnquiryNotificationSafeAsync(int employeeId, string message, int enquiryId)
        {
            try
            {
                await _notificationHelper.SendNotificationToEmployeeAsync(employeeId, message, "Enquiry", enquiryId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Notification delivery failed for Employee {EmployeeId} on Enquiry {EnquiryId}.", employeeId, enquiryId);
            }
        }
    }
}
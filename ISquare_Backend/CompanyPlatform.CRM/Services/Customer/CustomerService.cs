using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using CompanyPlatform.CRM.DTO;
using CompanyPlatform.CRM.DTO.Customer;
using CompanyPlatform.CRM.DTO.Company;
using CompanyPlatform.CRM.Services.Company;
using CompanyPlatform.CRM.Services.Notification;
using CompanyPlatform.Core.Repository;
using CompanyPlatform.Core.Models;
using CompanyPlatform.Core.Models.CRM;

using CompanyModel = CompanyPlatform.Core.Models.CRM.Company;
using CompanyAddressModel = CompanyPlatform.Core.Models.CRM.CompanyAddress;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using BDEUserModel = CompanyPlatform.Core.Models.CRM.BDEUser;
using IndustryModel = CompanyPlatform.Core.Models.CRM.Industry;
using CustomerStatusModel = CompanyPlatform.Core.Models.CRM.CustomerStatus;
using CustomerSourceModel = CompanyPlatform.Core.Models.CRM.CustomerSource.CustomerSource;
using CustomerAreaModel = CompanyPlatform.Core.Models.CRM.CustomerArea.CustomerArea;
using PaymentTermModel = CompanyPlatform.Core.Models.CRM.PaymentTerm.PaymentTerm;
using StateModel = CompanyPlatform.Core.Models.CRM.State;
using CountryModel = CompanyPlatform.Core.Models.CRM.Country;
using CityModel = CompanyPlatform.Core.Models.CRM.City;

namespace CompanyPlatform.CRM.Services.Customer
{
#pragma warning disable CS0618 // Type or member is obsolete
    public class CustomerService : ICustomerService, ICompanyService
#pragma warning restore CS0618
    {
        private readonly IRepositories<CompanyModel> _repository;
        private readonly IRepositories<CompanyAddressModel> _addressRepository;
        private readonly IRepositories<EmployeeModel> _employeeRepository;
        private readonly IRepositories<BDEUserModel> _bdeUserRepository;
        private readonly IRepositories<StateModel> _stateRepository;
        private readonly IRepositories<CountryModel> _countryRepository;
        private readonly IRepositories<CityModel> _cityRepository;
        private readonly IRepositories<IndustryModel> _industryRepository;
        private readonly IRepositories<CustomerStatusModel> _statusRepository;
        private readonly IRepositories<CustomerSourceModel> _sourceRepository;
        private readonly IRepositories<CustomerAreaModel> _areaRepository;
        private readonly IRepositories<PaymentTermModel> _paymentTermRepository;
        private readonly INotificationHelper _notificationHelper;
        private readonly ILogger<CustomerService> _logger;
        private static readonly SemaphoreSlim _codeLock = new SemaphoreSlim(1, 1);

        public CustomerService(
            IRepositories<CompanyModel> repository,
            IRepositories<CompanyAddressModel> addressRepository,
            IRepositories<EmployeeModel> employeeRepository,
            IRepositories<BDEUserModel> bdeUserRepository,
            IRepositories<StateModel> stateRepository,
            IRepositories<CountryModel> countryRepository,
            IRepositories<CityModel> cityRepository,
            IRepositories<IndustryModel> industryRepository,
            IRepositories<CustomerStatusModel> statusRepository,
            IRepositories<CustomerSourceModel> sourceRepository,
            IRepositories<CustomerAreaModel> areaRepository,
            IRepositories<PaymentTermModel> paymentTermRepository,
            INotificationHelper notificationHelper,
            ILogger<CustomerService> logger)
        {
            _repository = repository;
            _addressRepository = addressRepository;
            _employeeRepository = employeeRepository;
            _bdeUserRepository = bdeUserRepository;
            _stateRepository = stateRepository;
            _countryRepository = countryRepository;
            _cityRepository = cityRepository;
            _industryRepository = industryRepository;
            _statusRepository = statusRepository;
            _sourceRepository = sourceRepository;
            _areaRepository = areaRepository;
            _paymentTermRepository = paymentTermRepository;
            _notificationHelper = notificationHelper;
            _logger = logger;
        }

        public async Task<string> GetNextCustomerCodeAsync()
        {
            await _codeLock.WaitAsync();
            try
            {
                return await GenerateNextCustomerCodeInternalAsync();
            }
            finally
            {
                _codeLock.Release();
            }
        }

        private async Task<string> GenerateNextCustomerCodeInternalAsync()
        {
            var companies = (await _repository.GetAll()).ToList();
            int maxNumber = 0;
            var existingCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var c in companies)
            {
                if (string.IsNullOrWhiteSpace(c.CompanyCode))
                    continue;

                var code = c.CompanyCode.Trim();
                existingCodes.Add(code);

                // Match patterns like CUST001, CUST-001, CMP#001, etc.
                var match = System.Text.RegularExpressions.Regex.Match(
                    code,
                    @"^(?:CUST-?|CMP#?)(\d+)$",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase
                );

                if (match.Success && int.TryParse(match.Groups[1].Value, out int numVal))
                {
                    if (numVal > maxNumber)
                    {
                        maxNumber = numVal;
                    }
                }
                else
                {
                    // Fallback: check if the string contains any digits
                    var digitsMatch = System.Text.RegularExpressions.Regex.Match(code, @"\d+");
                    if (digitsMatch.Success && int.TryParse(digitsMatch.Value, out int fallbackNum))
                    {
                        if (fallbackNum > maxNumber)
                        {
                            maxNumber = fallbackNum;
                        }
                    }
                }
            }

            int nextNumber = maxNumber + 1;
            string candidateCode = $"CUST{nextNumber:D3}";

            // Ensure candidate code does not collide with any existing code
            while (existingCodes.Contains(candidateCode))
            {
                nextNumber++;
                candidateCode = $"CUST{nextNumber:D3}";
            }

            return candidateCode;
        }

        private async Task<(int countryId, int stateId, int cityId)> EnsureDefaultLocationMastersAsync(
            List<CountryModel> validCountries,
            List<StateModel> validStates,
            List<CityModel> validCities)
        {
            if (!validCountries.Any())
            {
                var defaultCountry = new CountryModel
                {
                    CountryName = "India",
                    CountryCode = "IN",
                    ISOCode = "IND",
                    IsActive = true,
                    CreatedDate = DateTime.UtcNow
                };
                await _countryRepository.Create(defaultCountry);
                validCountries.Add(defaultCountry);
            }

            int countryId = validCountries.First().CountryId;

            if (!validStates.Any(s => s.CountryId == countryId))
            {
                var defaultState = new StateModel
                {
                    CountryId = countryId,
                    StateName = "Maharashtra",
                    StateCode = "MH",
                    IsActive = true,
                    CreatedDate = DateTime.UtcNow
                };
                await _stateRepository.Create(defaultState);
                validStates.Add(defaultState);
            }

            int stateId = validStates.First(s => s.CountryId == countryId).StateId;

            if (!validCities.Any(c => c.StateId == stateId))
            {
                var defaultCity = new CityModel
                {
                    StateId = stateId,
                    CityName = "Mumbai",
                    IsActive = true,
                    CreatedDate = DateTime.UtcNow
                };
                await _cityRepository.Create(defaultCity);
                validCities.Add(defaultCity);
            }

            int cityId = validCities.First(c => c.StateId == stateId).CityId;

            return (countryId, stateId, cityId);
        }

        public async Task<IEnumerable<CustomerDto>> GetAllCustomersAsync()
        {
            _logger.LogInformation("Fetching all active customers.");

            var items = (await _repository.GetAll()).Where(c => !c.IsDeleted).ToList();
            var states = (await _stateRepository.GetAll()).ToList();
            var countries = (await _countryRepository.GetAll()).ToList();
            var cities = (await _cityRepository.GetAll()).ToList();
            var industries = (await _industryRepository.GetAll()).ToList();
            var statuses = (await _statusRepository.GetAll()).ToList();
            var sources = (await _sourceRepository.GetAll()).ToList();
            var areas = (await _areaRepository.GetAll()).ToList();
            var paymentTerms = (await _paymentTermRepository.GetAll()).ToList();
            var employees = (await _employeeRepository.GetAll()).ToList();
            var bdeUsers = (await _bdeUserRepository.GetAll()).ToList();
            var addresses = (await _addressRepository.GetAll()).Where(a => !a.IsDeleted).ToList();

            return items.Select(c => MapToCustomerDto(c, states, countries, cities, industries, statuses, sources, areas, paymentTerms, employees, bdeUsers, addresses));
        }

        public async Task<CustomerDto?> GetCustomerByIdAsync(int id)
        {
            _logger.LogInformation("Fetching Customer with ID: {CustomerId}", id);

            var item = await _repository.GetByIdAsync(id);
            if (item == null || item.IsDeleted)
            {
                _logger.LogWarning("Customer with ID {CustomerId} not found or deleted.", id);
                return null;
            }

            var states = (await _stateRepository.GetAll()).ToList();
            var countries = (await _countryRepository.GetAll()).ToList();
            var cities = (await _cityRepository.GetAll()).ToList();
            var industries = (await _industryRepository.GetAll()).ToList();
            var statuses = (await _statusRepository.GetAll()).ToList();
            var sources = (await _sourceRepository.GetAll()).ToList();
            var areas = (await _areaRepository.GetAll()).ToList();
            var paymentTerms = (await _paymentTermRepository.GetAll()).ToList();
            var employees = (await _employeeRepository.GetAll()).ToList();
            var bdeUsers = (await _bdeUserRepository.GetAll()).ToList();
            var addresses = (await _addressRepository.FindByCondition(a => a.CompanyId == id && !a.IsDeleted)).ToList();

            return MapToCustomerDto(item, states, countries, cities, industries, statuses, sources, areas, paymentTerms, employees, bdeUsers, addresses);
        }

        public async Task<CustomerDto> CreateCustomerAsync(CustomerCreateDto dto)
        {
            _logger.LogInformation("Creating Customer: {CustomerName}", dto.CustomerName);

            await _codeLock.WaitAsync();
            try
            {
                var companies = (await _repository.GetAll()).ToList();

                // Exact Mobile Number duplicate check: Prevent duplicate Customer Master records with the same Mobile Number
                var normalizedMobile = NormalizeMobile(dto.Mobile);
                if (!string.IsNullOrWhiteSpace(normalizedMobile))
                {
                    var existingMobileCustomer = companies.FirstOrDefault(c =>
                        !c.IsDeleted &&
                        (NormalizeMobile(c.Mobile) == normalizedMobile ||
                         NormalizeMobile(c.AlternateMobile) == normalizedMobile));

                    if (existingMobileCustomer != null)
                    {
                        _logger.LogWarning("Duplicate Mobile detected on create: '{Mobile}' matches Customer {CustomerCode} ({CustomerName})",
                            dto.Mobile, existingMobileCustomer.CompanyCode, existingMobileCustomer.CompanyName);
                        throw new InvalidOperationException($"Cannot create duplicate customer. A customer with Mobile Number '{dto.Mobile!.Trim()}' already exists ({existingMobileCustomer.CompanyCode} - {existingMobileCustomer.CompanyName}). Please add an address to the existing customer instead.");
                    }
                }

                var existingCodes = new HashSet<string>(
                    companies.Where(c => !string.IsNullOrWhiteSpace(c.CompanyCode))
                             .Select(c => c.CompanyCode.Trim()),
                    StringComparer.OrdinalIgnoreCase
                );

                string code;
                if (!string.IsNullOrWhiteSpace(dto.CustomerCode) && !existingCodes.Contains(dto.CustomerCode.Trim()))
                {
                    code = dto.CustomerCode.Trim();
                }
                else
                {
                    code = await GenerateNextCustomerCodeInternalAsync();
                }

                // Sanitize Foreign Keys against tbl_Employee and master tables to prevent FK constraint crashes
                var employees = (await _employeeRepository.GetAll()).ToList();
                var validEmployeeIds = new HashSet<int>(employees.Where(e => !e.IsDeleted).Select(e => e.ID));
                var allBdes = (await _bdeUserRepository.GetAll()).ToList();

                int? validDirectorId = null;
                if (dto.DirectorId.HasValue && dto.DirectorId.Value > 0)
                {
                    if (validEmployeeIds.Contains(dto.DirectorId.Value))
                    {
                        validDirectorId = dto.DirectorId.Value;
                    }
                    else if (!string.IsNullOrWhiteSpace(dto.DirectorName))
                    {
                        var matchedDir = employees.FirstOrDefault(e => !e.IsDeleted &&
                            (e.FirstName + " " + e.LastName).Trim().Equals(dto.DirectorName.Trim(), StringComparison.OrdinalIgnoreCase));
                        if (matchedDir != null) validDirectorId = matchedDir.ID;
                    }
                }

                int? validBdeUserId = null;
                if (dto.BDEUserId.HasValue && dto.BDEUserId.Value > 0)
                {
                    if (validEmployeeIds.Contains(dto.BDEUserId.Value))
                    {
                        validBdeUserId = dto.BDEUserId.Value;
                    }
                    else
                    {
                        var bdeUserRec = allBdes.FirstOrDefault(b => b.ID == dto.BDEUserId.Value);
                        string targetName = dto.BDEUserName ?? bdeUserRec?.Value ?? "";
                        if (!string.IsNullOrWhiteSpace(targetName))
                        {
                            var matchedEmp = employees.FirstOrDefault(e => !e.IsDeleted &&
                                ((e.FirstName + " " + e.LastName).Trim().Equals(targetName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                                 (e.FirstName ?? "").Trim().Equals(targetName.Trim(), StringComparison.OrdinalIgnoreCase)));
                            if (matchedEmp != null) validBdeUserId = matchedEmp.ID;
                        }
                    }
                }

                int? validSalesCoordinatorId = null;
                if (dto.SalesCoordinatorId.HasValue && dto.SalesCoordinatorId.Value > 0)
                {
                    if (validEmployeeIds.Contains(dto.SalesCoordinatorId.Value))
                    {
                        validSalesCoordinatorId = dto.SalesCoordinatorId.Value;
                    }
                    else if (!string.IsNullOrWhiteSpace(dto.SalesCoordinatorName))
                    {
                        var matchedSc = employees.FirstOrDefault(e => !e.IsDeleted &&
                            ((e.FirstName + " " + e.LastName).Trim().Equals(dto.SalesCoordinatorName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                             (e.FirstName ?? "").Trim().Equals(dto.SalesCoordinatorName.Trim(), StringComparison.OrdinalIgnoreCase)));
                        if (matchedSc != null) validSalesCoordinatorId = matchedSc.ID;
                    }
                }

                int? validCustomerOwnerId = null;
                if (dto.CustomerOwnerId.HasValue && dto.CustomerOwnerId.Value > 0 && validEmployeeIds.Contains(dto.CustomerOwnerId.Value))
                {
                    validCustomerOwnerId = dto.CustomerOwnerId.Value;
                }

                var industries = (await _industryRepository.GetAll()).ToList();
                int? validIndustryId = (dto.IndustryId.HasValue && dto.IndustryId.Value > 0 && industries.Any(i => i.IndustryId == dto.IndustryId.Value)) ? dto.IndustryId.Value : null;

                var statuses = (await _statusRepository.GetAll()).ToList();
                int? validStatusId = (dto.CustomerStatusId.HasValue && dto.CustomerStatusId.Value > 0 && statuses.Any(s => s.CustomerStatusId == dto.CustomerStatusId.Value)) ? dto.CustomerStatusId.Value : null;

                var sources = (await _sourceRepository.GetAll()).ToList();
                int? validSourceId = (dto.CustomerSourceId.HasValue && dto.CustomerSourceId.Value > 0 && sources.Any(s => s.CustomerSourceId == dto.CustomerSourceId.Value)) ? dto.CustomerSourceId.Value : null;

                var areas = (await _areaRepository.GetAll()).ToList();
                int? validAreaId = (dto.CustomerAreaId.HasValue && dto.CustomerAreaId.Value > 0 && areas.Any(a => a.CustomerAreaId == dto.CustomerAreaId.Value)) ? dto.CustomerAreaId.Value : null;

                var paymentTerms = (await _paymentTermRepository.GetAll()).ToList();
                int? pTermId = dto.PaymentTermsId ?? dto.PaymentTermId;
                int? validPaymentTermsId = (pTermId.HasValue && pTermId.Value > 0 && paymentTerms.Any(p => p.PaymentTermId == pTermId.Value)) ? pTermId.Value : null;

            var entity = new CompanyModel
            {
                CompanyCode = code,
                CompanyName = !string.IsNullOrWhiteSpace(dto.CompanyName) ? dto.CompanyName : dto.CustomerName,
                CustomerName = dto.CustomerName,
                CustomerShortName = dto.CustomerShortName,
                CompanyGroup = dto.CompanyGroup,
                PlantCode = dto.PlantCode,
                Email = dto.Email,
                AlternateEmail = dto.AlternateEmail,
                Mobile = dto.Mobile,
                AlternateMobile = dto.AlternateMobile,

                IndustryId = validIndustryId,
                CompanyStatusId = validStatusId,
                CustomerSourceId = validSourceId,
                CustomerAreaId = validAreaId,
                PaymentTermsId = validPaymentTermsId,

                PAN = dto.PAN,
                TAN = dto.TAN,
                GSTIN = dto.GSTIN,
                CIN = dto.CIN,
                MSMENumber = dto.MSMENumber,

                DirectorId = validDirectorId,
                BDEUserId = validBdeUserId,
                SalesCoordinatorId = validSalesCoordinatorId,
                SalesCoordinatorName = dto.SalesCoordinatorName,
                CustomerOwnerId = validCustomerOwnerId,

                RegistrationDate = dto.RegistrationDate,
                VisitedDate = dto.VisitedDate,
                Remarks = dto.Remarks,
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedDate = DateTime.UtcNow
            };

            var validCountries = (await _countryRepository.GetAll()).ToList();
            var validStates = (await _stateRepository.GetAll()).ToList();
            var validCities = (await _cityRepository.GetAll()).ToList();

            int defaultCreatedBy = validEmployeeIds.FirstOrDefault(id => id > 0);
            if (defaultCreatedBy <= 0) defaultCreatedBy = employees.FirstOrDefault()?.ID ?? 1;

            if (dto.Addresses != null && dto.Addresses.Any())
            {
                var (defaultCountryId, defaultStateId, defaultCityId) = await EnsureDefaultLocationMastersAsync(validCountries, validStates, validCities);

                var pri = dto.Addresses.FirstOrDefault(a => a.IsPrimary) ?? dto.Addresses.First();
                entity.Address = pri.Address;
                entity.CountryId = pri.CountryId > 0 && validCountries.Any(c => c.CountryId == pri.CountryId) ? pri.CountryId : defaultCountryId;
                entity.StateId = pri.StateId > 0 && validStates.Any(s => s.StateId == pri.StateId) ? pri.StateId : defaultStateId;
                entity.CityId = pri.CityId > 0 && validCities.Any(c => c.CityId == pri.CityId) ? pri.CityId : defaultCityId;
                entity.Pincode = string.IsNullOrWhiteSpace(pri.Pincode) ? "000000" : pri.Pincode.Trim();
            }

            await _repository.Create(entity);

            dto.CustomerId = entity.CompanyId;
            dto.CompanyId = entity.CompanyId;
            dto.CustomerCode = entity.CompanyCode;
            dto.SalesCoordinatorName = entity.SalesCoordinatorName;
            dto.IsActive = entity.IsActive;
            dto.IsDeleted = entity.IsDeleted;

            // Handle addresses if provided
            if (dto.Addresses != null && dto.Addresses.Any())
            {
                var (defaultCountryId, defaultStateId, defaultCityId) = await EnsureDefaultLocationMastersAsync(validCountries, validStates, validCities);

                foreach (var addr in dto.Addresses)
                {
                    int cId = addr.CountryId > 0 && validCountries.Any(c => c.CountryId == addr.CountryId) ? addr.CountryId : defaultCountryId;
                    int sId = addr.StateId > 0 && validStates.Any(s => s.StateId == addr.StateId) ? addr.StateId : defaultStateId;
                    int cityId = addr.CityId > 0 && validCities.Any(c => c.CityId == addr.CityId) ? addr.CityId : defaultCityId;
                    int createdBy = (addr.CreatedBy > 0 && validEmployeeIds.Contains(addr.CreatedBy)) ? addr.CreatedBy : defaultCreatedBy;

                    var addressEntity = new CompanyAddressModel
                    {
                        CompanyId = entity.CompanyId,
                        AddressType = string.IsNullOrWhiteSpace(addr.AddressType) ? "Registered" : addr.AddressType,
                        Address = addr.Address ?? string.Empty,
                        LocationName = addr.LocationName,
                        PlantCode = addr.PlantCode,
                        IsBilling = addr.IsBilling,
                        IsDelivery = addr.IsDelivery,
                        CountryId = cId,
                        StateId = sId,
                        CityId = cityId,
                        Pincode = string.IsNullOrWhiteSpace(addr.Pincode) ? "000000" : addr.Pincode.Trim(),
                        IsPrimary = addr.IsPrimary,
                        IsActive = true,
                        IsDeleted = false,
                        CreatedBy = createdBy,
                        CreatedDate = DateTime.UtcNow
                    };
                    await _addressRepository.Create(addressEntity);
                    addr.AddressId = addressEntity.AddressId;
                    addr.CompanyId = entity.CompanyId;
                }
            }

            await NotifyCustomerCreatedAsync(entity);

            return dto;
            }
            finally
            {
                _codeLock.Release();
            }
        }

        public async Task<bool> UpdateCustomerAsync(int id, CustomerUpdateDto dto)
        {
            _logger.LogInformation("Updating Customer with ID: {CustomerId}", id);

            var entity = await _repository.GetByIdAsync(id);
            if (entity == null || entity.IsDeleted)
                return false;

            // Capture previous assignment and status values before mutation
            int? oldDirectorId = entity.DirectorId;
            int? oldBdeUserId = entity.BDEUserId;
            int? oldSalesCoordinatorId = entity.SalesCoordinatorId;
            int? oldCustomerOwnerId = entity.CustomerOwnerId;
            int? oldCompanyStatusId = entity.CompanyStatusId;
            bool oldIsActive = entity.IsActive;

            // Check duplicate Mobile Number only if Mobile was changed to a different value
            var normalizedMobile = NormalizeMobile(dto.Mobile);
            if (!string.IsNullOrWhiteSpace(normalizedMobile))
            {
                var currentNormalizedMobile = NormalizeMobile(entity.Mobile);
                if (normalizedMobile != currentNormalizedMobile)
                {
                    var allActiveCompanies = (await _repository.GetAll()).Where(c => !c.IsDeleted && c.CompanyId != id).ToList();
                    var duplicateMobile = allActiveCompanies.FirstOrDefault(c =>
                        NormalizeMobile(c.Mobile) == normalizedMobile ||
                        NormalizeMobile(c.AlternateMobile) == normalizedMobile);

                    if (duplicateMobile != null)
                    {
                        _logger.LogWarning("Duplicate Mobile detected on update: '{Mobile}' matches Customer {CustomerCode} ({CustomerName})",
                            dto.Mobile, duplicateMobile.CompanyCode, duplicateMobile.CompanyName);
                        throw new InvalidOperationException($"Cannot update customer. Another customer with Mobile Number '{dto.Mobile!.Trim()}' already exists ({duplicateMobile.CompanyCode} - {duplicateMobile.CompanyName}).");
                    }
                }
            }

            // Address ownership validation
            if (dto.Addresses != null && dto.Addresses.Any())
            {
                foreach (var addr in dto.Addresses)
                {
                    if (addr.AddressId > 0)
                    {
                        bool isOwner = await ValidateAddressOwnershipAsync(id, addr.AddressId);
                        if (!isOwner)
                        {
                            _logger.LogWarning("Address ownership validation failed. Address {AddressId} does not belong to Customer {CustomerId}", addr.AddressId, id);
                            throw new InvalidOperationException($"Address with ID {addr.AddressId} does not belong to Customer {id}.");
                        }
                    }
                }
            }
            // Ensure Customer Code remains unchanged when an existing customer is edited

            // Sanitize Foreign Keys against tbl_Employee and master tables
            var employees = (await _employeeRepository.GetAll()).ToList();
            var validEmployeeIds = new HashSet<int>(employees.Where(e => !e.IsDeleted).Select(e => e.ID));
            var allBdes = (await _bdeUserRepository.GetAll()).ToList();

            int? validDirectorId = null;
            if (dto.DirectorId.HasValue && dto.DirectorId.Value > 0)
            {
                if (validEmployeeIds.Contains(dto.DirectorId.Value))
                {
                    validDirectorId = dto.DirectorId.Value;
                }
                else if (!string.IsNullOrWhiteSpace(dto.DirectorName))
                {
                    var matchedDir = employees.FirstOrDefault(e => !e.IsDeleted &&
                        (e.FirstName + " " + e.LastName).Trim().Equals(dto.DirectorName.Trim(), StringComparison.OrdinalIgnoreCase));
                    if (matchedDir != null) validDirectorId = matchedDir.ID;
                }
            }

            int? validBdeUserId = null;
            if (dto.BDEUserId.HasValue && dto.BDEUserId.Value > 0)
            {
                if (validEmployeeIds.Contains(dto.BDEUserId.Value))
                {
                    validBdeUserId = dto.BDEUserId.Value;
                }
                else
                {
                    var bdeUserRec = allBdes.FirstOrDefault(b => b.ID == dto.BDEUserId.Value);
                    string targetName = dto.BDEUserName ?? bdeUserRec?.Value ?? "";
                    if (!string.IsNullOrWhiteSpace(targetName))
                    {
                        var matchedEmp = employees.FirstOrDefault(e => !e.IsDeleted &&
                            ((e.FirstName + " " + e.LastName).Trim().Equals(targetName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                             (e.FirstName ?? "").Trim().Equals(targetName.Trim(), StringComparison.OrdinalIgnoreCase)));
                        if (matchedEmp != null) validBdeUserId = matchedEmp.ID;
                    }
                }
            }

            int? validSalesCoordinatorId = null;
            if (dto.SalesCoordinatorId.HasValue && dto.SalesCoordinatorId.Value > 0)
            {
                if (validEmployeeIds.Contains(dto.SalesCoordinatorId.Value))
                {
                    validSalesCoordinatorId = dto.SalesCoordinatorId.Value;
                }
                else if (!string.IsNullOrWhiteSpace(dto.SalesCoordinatorName))
                {
                    var matchedSc = employees.FirstOrDefault(e => !e.IsDeleted &&
                        ((e.FirstName + " " + e.LastName).Trim().Equals(dto.SalesCoordinatorName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                         (e.FirstName ?? "").Trim().Equals(dto.SalesCoordinatorName.Trim(), StringComparison.OrdinalIgnoreCase)));
                    if (matchedSc != null) validSalesCoordinatorId = matchedSc.ID;
                }
            }

            int? validCustomerOwnerId = null;
            if (dto.CustomerOwnerId.HasValue && dto.CustomerOwnerId.Value > 0 && validEmployeeIds.Contains(dto.CustomerOwnerId.Value))
            {
                validCustomerOwnerId = dto.CustomerOwnerId.Value;
            }

            var industries = (await _industryRepository.GetAll()).ToList();
            int? validIndustryId = (dto.IndustryId.HasValue && dto.IndustryId.Value > 0 && industries.Any(i => i.IndustryId == dto.IndustryId.Value)) ? dto.IndustryId.Value : null;

            var statuses = (await _statusRepository.GetAll()).ToList();
            int? validStatusId = (dto.CustomerStatusId.HasValue && dto.CustomerStatusId.Value > 0 && statuses.Any(s => s.CustomerStatusId == dto.CustomerStatusId.Value)) ? dto.CustomerStatusId.Value : null;

            var sources = (await _sourceRepository.GetAll()).ToList();
            int? validSourceId = (dto.CustomerSourceId.HasValue && dto.CustomerSourceId.Value > 0 && sources.Any(s => s.CustomerSourceId == dto.CustomerSourceId.Value)) ? dto.CustomerSourceId.Value : null;

            var areas = (await _areaRepository.GetAll()).ToList();
            int? validAreaId = (dto.CustomerAreaId.HasValue && dto.CustomerAreaId.Value > 0 && areas.Any(a => a.CustomerAreaId == dto.CustomerAreaId.Value)) ? dto.CustomerAreaId.Value : null;

            var paymentTerms = (await _paymentTermRepository.GetAll()).ToList();
            int? pTermId = dto.PaymentTermsId ?? dto.PaymentTermId;
            int? validPaymentTermsId = (pTermId.HasValue && pTermId.Value > 0 && paymentTerms.Any(p => p.PaymentTermId == pTermId.Value)) ? pTermId.Value : null;

            entity.CustomerName = dto.CustomerName;
            entity.CompanyName = !string.IsNullOrWhiteSpace(dto.CompanyName) ? dto.CompanyName : dto.CustomerName;
            entity.CustomerShortName = dto.CustomerShortName;
            entity.CompanyGroup = dto.CompanyGroup;
            entity.PlantCode = dto.PlantCode;
            entity.Email = dto.Email;
            entity.AlternateEmail = dto.AlternateEmail;
            entity.Mobile = dto.Mobile;
            entity.AlternateMobile = dto.AlternateMobile;

            entity.IndustryId = validIndustryId;
            entity.CompanyStatusId = validStatusId;
            entity.CustomerSourceId = validSourceId;
            entity.CustomerAreaId = validAreaId;
            entity.PaymentTermsId = validPaymentTermsId;

            entity.PAN = dto.PAN;
            entity.TAN = dto.TAN;
            entity.GSTIN = dto.GSTIN;
            entity.CIN = dto.CIN;
            entity.MSMENumber = dto.MSMENumber;

            entity.DirectorId = validDirectorId;
            entity.BDEUserId = validBdeUserId;
            entity.SalesCoordinatorId = validSalesCoordinatorId;
            entity.SalesCoordinatorName = dto.SalesCoordinatorName;
            entity.CustomerOwnerId = validCustomerOwnerId;

            var validCountries = (await _countryRepository.GetAll()).ToList();
            var validStates = (await _stateRepository.GetAll()).ToList();
            var validCities = (await _cityRepository.GetAll()).ToList();

            int defaultCreatedBy = validEmployeeIds.FirstOrDefault(id => id > 0);
            if (defaultCreatedBy <= 0) defaultCreatedBy = employees.FirstOrDefault()?.ID ?? 1;

            if (dto.Addresses != null && dto.Addresses.Any())
            {
                var (defaultCountryId, defaultStateId, defaultCityId) = await EnsureDefaultLocationMastersAsync(validCountries, validStates, validCities);

                var pri = dto.Addresses.FirstOrDefault(a => a.IsPrimary) ?? dto.Addresses.First();
                entity.Address = pri.Address;
                entity.CountryId = pri.CountryId > 0 && validCountries.Any(c => c.CountryId == pri.CountryId) ? pri.CountryId : defaultCountryId;
                entity.StateId = pri.StateId > 0 && validStates.Any(s => s.StateId == pri.StateId) ? pri.StateId : defaultStateId;
                entity.CityId = pri.CityId > 0 && validCities.Any(c => c.CityId == pri.CityId) ? pri.CityId : defaultCityId;
                entity.Pincode = pri.Pincode;
            }

            entity.RegistrationDate = dto.RegistrationDate;
            entity.VisitedDate = dto.VisitedDate;
            entity.Remarks = dto.Remarks;
            entity.IsActive = dto.IsActive;
            entity.UpdatedDate = DateTime.UtcNow;

            await _repository.Update(entity);

            await NotifyCustomerUpdatedAsync(
                entity,
                employees,
                oldDirectorId,
                oldBdeUserId,
                oldSalesCoordinatorId,
                oldCustomerOwnerId,
                oldCompanyStatusId,
                oldIsActive);

            // Handle updated addresses if supplied
            if (dto.Addresses != null && dto.Addresses.Any())
            {
                var (defaultCountryId, defaultStateId, defaultCityId) = await EnsureDefaultLocationMastersAsync(validCountries, validStates, validCities);

                foreach (var addr in dto.Addresses)
                {
                    int cId = addr.CountryId > 0 && validCountries.Any(c => c.CountryId == addr.CountryId) ? addr.CountryId : defaultCountryId;
                    int sId = addr.StateId > 0 && validStates.Any(s => s.StateId == addr.StateId) ? addr.StateId : defaultStateId;
                    int cityId = addr.CityId > 0 && validCities.Any(c => c.CityId == addr.CityId) ? addr.CityId : defaultCityId;
                    int createdBy = (addr.CreatedBy > 0 && validEmployeeIds.Contains(addr.CreatedBy)) ? addr.CreatedBy : defaultCreatedBy;

                    if (addr.AddressId > 0)
                    {
                        var existingAddr = await _addressRepository.GetByIdAsync(addr.AddressId);
                        if (existingAddr != null && existingAddr.CompanyId == id)
                        {
                            existingAddr.AddressType = string.IsNullOrWhiteSpace(addr.AddressType) ? "Registered" : addr.AddressType;
                            existingAddr.Address = addr.Address ?? string.Empty;
                            existingAddr.LocationName = addr.LocationName;
                            existingAddr.PlantCode = addr.PlantCode;
                            existingAddr.IsBilling = addr.IsBilling;
                            existingAddr.IsDelivery = addr.IsDelivery;
                            existingAddr.CountryId = cId;
                            existingAddr.StateId = sId;
                            existingAddr.CityId = cityId;
                            existingAddr.Pincode = addr.Pincode ?? string.Empty;
                            existingAddr.IsPrimary = addr.IsPrimary;
                            existingAddr.IsActive = addr.IsActive;
                            await _addressRepository.Update(existingAddr);
                        }
                    }
                    else
                    {
                        var newAddr = new CompanyAddressModel
                        {
                            CompanyId = id,
                            AddressType = string.IsNullOrWhiteSpace(addr.AddressType) ? "Registered" : addr.AddressType,
                            Address = addr.Address ?? string.Empty,
                            LocationName = addr.LocationName,
                            PlantCode = addr.PlantCode,
                            IsBilling = addr.IsBilling,
                            IsDelivery = addr.IsDelivery,
                            CountryId = cId,
                            StateId = sId,
                            CityId = cityId,
                            Pincode = addr.Pincode ?? string.Empty,
                            IsPrimary = addr.IsPrimary,
                            IsActive = true,
                            IsDeleted = false,
                            CreatedBy = createdBy,
                            CreatedDate = DateTime.UtcNow
                        };
                        await _addressRepository.Create(newAddr);
                        addr.AddressId = newAddr.AddressId;
                        addr.CompanyId = id;
                    }
                }
            }

            return true;
        }

        public async Task<bool> DeleteCustomerAsync(int id)
        {
            _logger.LogInformation("Soft-deleting Customer with ID: {CustomerId}", id);

            var item = await _repository.GetByIdAsync(id);
            if (item == null)
                return false;

            item.IsDeleted = true;
            item.UpdatedDate = DateTime.UtcNow;
            await _repository.Update(item);

            // Also mark associated addresses as deleted
            var addresses = await _addressRepository.FindByCondition(a => a.CompanyId == id && !a.IsDeleted);
            foreach (var addr in addresses)
            {
                addr.IsDeleted = true;
                await _addressRepository.Update(addr);
            }

            return true;
        }

        public async Task<IEnumerable<CompanyAddressDto>> GetCustomerAddressesAsync(int customerId)
        {
            _logger.LogInformation("Fetching addresses for Customer ID: {CustomerId}", customerId);

            var addresses = await _addressRepository.FindByCondition(a => a.CompanyId == customerId && !a.IsDeleted);
            return addresses.Select(a => new CompanyAddressDto
            {
                AddressId = a.AddressId,
                CompanyId = a.CompanyId,
                AddressType = a.AddressType,
                Address = a.Address,
                LocationName = a.LocationName,
                PlantCode = a.PlantCode,
                IsBilling = a.IsBilling,
                IsDelivery = a.IsDelivery,
                CountryId = a.CountryId,
                StateId = a.StateId,
                CityId = a.CityId,
                Pincode = a.Pincode,
                IsPrimary = a.IsPrimary,
                IsActive = a.IsActive,
                CreatedBy = a.CreatedBy,
                CreatedDate = a.CreatedDate
            });
        }

        public async Task<bool> ValidateAddressOwnershipAsync(int customerId, int addressId)
        {
            var addr = await _addressRepository.GetByIdAsync(addressId);
            if (addr == null || addr.IsDeleted)
                return false;

            return addr.CompanyId == customerId;
        }

        private static CustomerDto MapToCustomerDto(
            CompanyModel c,
            List<StateModel> states,
            List<CountryModel> countries,
            List<CityModel> cities,
            List<IndustryModel> industries,
            List<CustomerStatusModel> statuses,
            List<CustomerSourceModel> sources,
            List<CustomerAreaModel> areas,
            List<PaymentTermModel> paymentTerms,
            List<EmployeeModel> employees,
            List<BDEUserModel> bdeUsers,
            List<CompanyAddressModel> addresses)
        {
            var state = c.StateId.HasValue ? states.FirstOrDefault(s => s.StateId == c.StateId.Value) : null;
            var country = c.CountryId.HasValue ? countries.FirstOrDefault(co => co.CountryId == c.CountryId.Value) : null;
            var city = c.CityId.HasValue ? cities.FirstOrDefault(ci => ci.CityId == c.CityId.Value) : null;
            var industry = c.IndustryId.HasValue ? industries.FirstOrDefault(i => i.IndustryId == c.IndustryId.Value) : null;
            var status = c.CompanyStatusId.HasValue ? statuses.FirstOrDefault(st => st.CustomerStatusId == c.CompanyStatusId.Value) : null;
            var source = c.CustomerSourceId.HasValue ? sources.FirstOrDefault(so => so.CustomerSourceId == c.CustomerSourceId.Value) : null;
            var area = c.CustomerAreaId.HasValue ? areas.FirstOrDefault(ar => ar.CustomerAreaId == c.CustomerAreaId.Value) : null;
            var paymentTerm = c.PaymentTermsId.HasValue ? paymentTerms.FirstOrDefault(pt => pt.PaymentTermId == c.PaymentTermsId.Value) : null;

            var director = c.DirectorId.HasValue ? employees.FirstOrDefault(e => e.ID == c.DirectorId.Value) : null;
            var bdeRec = c.BDEUserId.HasValue 
                ? (bdeUsers.FirstOrDefault(b => b.ID == c.BDEUserId.Value) ?? 
                   bdeUsers.FirstOrDefault(b => int.TryParse(b.Code, out int bCode) && bCode == c.BDEUserId.Value))
                : null;
            var bdeUser = (bdeRec == null && c.BDEUserId.HasValue) ? employees.FirstOrDefault(e => e.ID == c.BDEUserId.Value) : null;
            string? bdeUserName = bdeRec != null && !string.IsNullOrWhiteSpace(bdeRec.Value)
                ? bdeRec.Value
                : (bdeUser != null ? $"{bdeUser.FirstName} {bdeUser.LastName}".Trim() : null);
            var salesCoord = c.SalesCoordinatorId.HasValue ? employees.FirstOrDefault(e => e.ID == c.SalesCoordinatorId.Value) : null;
            var customerOwnerEmp = c.CustomerOwnerId.HasValue ? employees.FirstOrDefault(e => e.ID == c.CustomerOwnerId.Value) : null;
            var customerOwnerBde = (customerOwnerEmp == null && c.CustomerOwnerId.HasValue) ? bdeUsers.FirstOrDefault(b => b.ID == c.CustomerOwnerId.Value) : null;

            string? customerOwnerName = customerOwnerEmp != null 
                ? $"{customerOwnerEmp.FirstName} {customerOwnerEmp.LastName}".Trim()
                : customerOwnerBde?.Value ?? c.OwnerName;

            var custAddresses = addresses
                .Where(a => a.CompanyId == c.CompanyId)
                .Select(a => new CompanyAddressDto
                {
                    AddressId = a.AddressId,
                    CompanyId = a.CompanyId,
                    AddressType = a.AddressType,
                    Address = a.Address,
                    LocationName = a.LocationName,
                    PlantCode = a.PlantCode,
                    IsBilling = a.IsBilling,
                    IsDelivery = a.IsDelivery,
                    CountryId = a.CountryId,
                    StateId = a.StateId,
                    CityId = a.CityId,
                    Pincode = a.Pincode,
                    IsPrimary = a.IsPrimary,
                    IsActive = a.IsActive,
                    CreatedBy = a.CreatedBy,
                    CreatedDate = a.CreatedDate
                })
                .ToList();

            return new CustomerDto
            {
                CustomerId = c.CompanyId,
                CompanyId = c.CompanyId,
                CustomerCode = c.CompanyCode,
                CustomerName = !string.IsNullOrWhiteSpace(c.CustomerName) ? c.CustomerName : c.CompanyName,
                CustomerShortName = c.CustomerShortName,
                CompanyName = c.CompanyName,
                CompanyGroup = c.CompanyGroup,
                PlantCode = c.PlantCode,
                Email = c.Email,
                AlternateEmail = c.AlternateEmail,
                Mobile = c.Mobile,
                AlternateMobile = c.AlternateMobile,

                IndustryId = c.IndustryId,

                CustomerStatusId = c.CompanyStatusId,

                CustomerSourceId = c.CustomerSourceId,

                CustomerAreaId = c.CustomerAreaId,

                PaymentTermsId = c.PaymentTermsId,
                PaymentTermId = c.PaymentTermsId,

                PAN = c.PAN,
                TAN = c.TAN,
                GSTIN = c.GSTIN,
                CIN = c.CIN,
                MSMENumber = c.MSMENumber,

                DirectorId = c.DirectorId,
                DirectorName = director != null ? $"{director.FirstName} {director.LastName}".Trim() : null,

                BDEUserId = c.BDEUserId,
                BDEUserName = bdeUserName,

                SalesCoordinatorId = c.SalesCoordinatorId,
                SalesCoordinatorName = !string.IsNullOrWhiteSpace(c.SalesCoordinatorName) ? c.SalesCoordinatorName : (salesCoord != null ? $"{salesCoord.FirstName} {salesCoord.LastName}".Trim() : null),

                CustomerOwnerId = c.CustomerOwnerId,
                CustomerOwnerName = customerOwnerName,

                Addresses = custAddresses,

                RegistrationDate = c.RegistrationDate,
                VisitedDate = c.VisitedDate,
                Remarks = c.Remarks,
                IsActive = c.IsActive,
                IsDeleted = c.IsDeleted
            };
        }

#pragma warning disable CS0618 // Type or member is obsolete
        // Backward compatibility implementations for ICompanyService
        async Task<IEnumerable<CompanyDto>> ICompanyService.GetAllCompaniesAsync()
        {
            var customers = await GetAllCustomersAsync();
            return customers.Select(c => new CompanyDto
            {
                CustomerId = c.CustomerId,
                CompanyId = c.CompanyId,
                CustomerCode = c.CustomerCode,
                CustomerName = c.CustomerName,
                CustomerShortName = c.CustomerShortName,
                CompanyName = c.CompanyName,
                CompanyGroup = c.CompanyGroup,
                PlantCode = c.PlantCode,
                IndustryId = c.IndustryId,
                CustomerStatusId = c.CustomerStatusId,
                CustomerSourceId = c.CustomerSourceId,
                CustomerAreaId = c.CustomerAreaId,
                PaymentTermsId = c.PaymentTermsId,
                PaymentTermId = c.PaymentTermId,
                PAN = c.PAN,
                TAN = c.TAN,
                GSTIN = c.GSTIN,
                CIN = c.CIN,
                MSMENumber = c.MSMENumber,
                DirectorId = c.DirectorId,
                DirectorName = c.DirectorName,
                BDEUserId = c.BDEUserId,
                BDEUserName = c.BDEUserName,
                SalesCoordinatorId = c.SalesCoordinatorId,
                SalesCoordinatorName = c.SalesCoordinatorName,
                CustomerOwnerId = c.CustomerOwnerId,
                CustomerOwnerName = c.CustomerOwnerName,
                Addresses = c.Addresses,
                RegistrationDate = c.RegistrationDate,
                VisitedDate = c.VisitedDate,
                Remarks = c.Remarks,
                IsActive = c.IsActive,
                IsDeleted = c.IsDeleted
            });
        }

        async Task<CompanyDto> ICompanyService.GetCompanyByIdAsync(int id)
        {
            var customer = await GetCustomerByIdAsync(id);
            if (customer == null) return null!;
            return new CompanyDto
            {
                CustomerId = customer.CustomerId,
                CompanyId = customer.CompanyId,
                CustomerCode = customer.CustomerCode,
                CustomerName = customer.CustomerName,
                CustomerShortName = customer.CustomerShortName,
                CompanyName = customer.CompanyName,
                CompanyGroup = customer.CompanyGroup,
                PlantCode = customer.PlantCode,
                IndustryId = customer.IndustryId,
                CustomerStatusId = customer.CustomerStatusId,
                CustomerSourceId = customer.CustomerSourceId,
                CustomerAreaId = customer.CustomerAreaId,
                PaymentTermsId = customer.PaymentTermsId,
                PaymentTermId = customer.PaymentTermId,
                PAN = customer.PAN,
                TAN = customer.TAN,
                GSTIN = customer.GSTIN,
                CIN = customer.CIN,
                MSMENumber = customer.MSMENumber,
                DirectorId = customer.DirectorId,
                DirectorName = customer.DirectorName,
                BDEUserId = customer.BDEUserId,
                BDEUserName = customer.BDEUserName,
                SalesCoordinatorId = customer.SalesCoordinatorId,
                SalesCoordinatorName = customer.SalesCoordinatorName,
                CustomerOwnerId = customer.CustomerOwnerId,
                CustomerOwnerName = customer.CustomerOwnerName,
                Addresses = customer.Addresses,
                RegistrationDate = customer.RegistrationDate,
                VisitedDate = customer.VisitedDate,
                Remarks = customer.Remarks,
                IsActive = customer.IsActive,
                IsDeleted = customer.IsDeleted
            };
        }

        async Task<CompanyDto> ICompanyService.CreateCompanyAsync(CompanyDto companyDto)
        {
            var createDto = new CustomerCreateDto
            {
                CustomerId = companyDto.CustomerId,
                CompanyId = companyDto.CompanyId,
                CustomerCode = companyDto.CustomerCode,
                CustomerName = companyDto.CustomerName,
                CustomerShortName = companyDto.CustomerShortName,
                CompanyName = companyDto.CompanyName,
                CompanyGroup = companyDto.CompanyGroup,
                PlantCode = companyDto.PlantCode,
                IndustryId = companyDto.IndustryId,
                CustomerStatusId = companyDto.CustomerStatusId,
                CustomerSourceId = companyDto.CustomerSourceId,
                CustomerAreaId = companyDto.CustomerAreaId,
                PaymentTermsId = companyDto.PaymentTermsId ?? companyDto.PaymentTermId,
                PAN = companyDto.PAN,
                TAN = companyDto.TAN,
                GSTIN = companyDto.GSTIN,
                CIN = companyDto.CIN,
                MSMENumber = companyDto.MSMENumber,
                DirectorId = companyDto.DirectorId,
                BDEUserId = companyDto.BDEUserId,
                SalesCoordinatorId = companyDto.SalesCoordinatorId,
                SalesCoordinatorName = companyDto.SalesCoordinatorName,
                CustomerOwnerId = companyDto.CustomerOwnerId,
                Addresses = companyDto.Addresses,
                RegistrationDate = companyDto.RegistrationDate,
                VisitedDate = companyDto.VisitedDate,
                Remarks = companyDto.Remarks,
                IsActive = companyDto.IsActive
            };
            var result = await CreateCustomerAsync(createDto);
            companyDto.CustomerId = result.CustomerId;
            companyDto.CompanyId = result.CompanyId;
            companyDto.CustomerCode = result.CustomerCode;
            companyDto.IsActive = result.IsActive;
            companyDto.IsDeleted = result.IsDeleted;
            return companyDto;
        }

        Task<bool> ICompanyService.UpdateCompanyAsync(int id, CompanyDto companyDto)
        {
            var updateDto = new CustomerUpdateDto
            {
                CustomerId = companyDto.CustomerId,
                CompanyId = companyDto.CompanyId,
                CustomerCode = companyDto.CustomerCode,
                CustomerName = companyDto.CustomerName,
                CustomerShortName = companyDto.CustomerShortName,
                CompanyName = companyDto.CompanyName,
                CompanyGroup = companyDto.CompanyGroup,
                PlantCode = companyDto.PlantCode,
                IndustryId = companyDto.IndustryId,
                CustomerStatusId = companyDto.CustomerStatusId,
                CustomerSourceId = companyDto.CustomerSourceId,
                CustomerAreaId = companyDto.CustomerAreaId,
                PaymentTermsId = companyDto.PaymentTermsId ?? companyDto.PaymentTermId,
                PAN = companyDto.PAN,
                TAN = companyDto.TAN,
                GSTIN = companyDto.GSTIN,
                CIN = companyDto.CIN,
                MSMENumber = companyDto.MSMENumber,
                DirectorId = companyDto.DirectorId,
                BDEUserId = companyDto.BDEUserId,
                SalesCoordinatorId = companyDto.SalesCoordinatorId,
                CustomerOwnerId = companyDto.CustomerOwnerId,
                Addresses = companyDto.Addresses,
                RegistrationDate = companyDto.RegistrationDate,
                VisitedDate = companyDto.VisitedDate,
                Remarks = companyDto.Remarks,
                IsActive = companyDto.IsActive
            };
            return UpdateCustomerAsync(id, updateDto);
        }

        private static string NormalizeMobile(string? mobile)
        {
            if (string.IsNullOrWhiteSpace(mobile)) return string.Empty;
            var digits = new string(mobile.Where(char.IsDigit).ToArray());
            if (digits.Length >= 10)
                return digits.Substring(digits.Length - 10);
            return digits;
        }

        private static string NormalizeGstin(string? gstin)
        {
            if (string.IsNullOrWhiteSpace(gstin)) return string.Empty;
            return System.Text.RegularExpressions.Regex.Replace(gstin, @"\s+", "").ToUpperInvariant();
        }

        private static string NormalizeCompanyName(string? name)
        {
            if (string.IsNullOrWhiteSpace(name)) return string.Empty;
            return System.Text.RegularExpressions.Regex.Replace(name.ToLowerInvariant(), @"[^\w\d]", "");
        }

        private static string NormalizePincode(string? pin)
        {
            if (string.IsNullOrWhiteSpace(pin)) return string.Empty;
            return System.Text.RegularExpressions.Regex.Replace(pin, @"\s+", "").Trim();
        }

        public async Task<CustomerDuplicateCheckResultDto> CheckDuplicateAsync(CustomerDuplicateCheckDto dto)
        {
            _logger.LogInformation("Checking for duplicate customer. GSTIN: {GSTIN}, CompanyName: {CompanyName}, Pincode: {Pincode}",
                dto.GSTIN, dto.CompanyName, dto.Pincode);

            var result = new CustomerDuplicateCheckResultDto();
            var allCompanies = (await _repository.GetAll()).Where(c => !c.IsDeleted).ToList();

            if (dto.ExcludeCustomerId.HasValue && dto.ExcludeCustomerId.Value > 0)
            {
                allCompanies = allCompanies.Where(c => c.CompanyId != dto.ExcludeCustomerId.Value).ToList();
            }

            var normalizedMobile = NormalizeMobile(dto.Mobile);

            // 1. Exact Mobile Number Match Check (Hard Block)
            if (!string.IsNullOrWhiteSpace(normalizedMobile) && normalizedMobile.Length >= 10)
            {
                var mobileMatches = allCompanies.Where(c =>
                    NormalizeMobile(c.Mobile) == normalizedMobile ||
                    NormalizeMobile(c.AlternateMobile) == normalizedMobile
                ).ToList();

                if (mobileMatches.Any())
                {
                    result.IsDuplicate = true;
                    result.IsExactMatch = true;
                    result.IsPossibleMatch = false;
                    result.MatchType = "ExactMobileMatch";
                    result.Message = $"Customer with Mobile Number '{dto.Mobile!.Trim()}' already exists.";

                    var allAddresses = (await _addressRepository.GetAll()).Where(a => !a.IsDeleted).ToList();
                    var cities = (await _cityRepository.GetAll()).ToList();
                    var states = (await _stateRepository.GetAll()).ToList();

                    result.MatchedCustomers = mobileMatches.Select(c =>
                    {
                        var custAddrs = allAddresses.Where(a => a.CompanyId == c.CompanyId).ToList();
                        var priAddr = custAddrs.FirstOrDefault(a => a.IsPrimary) ?? custAddrs.FirstOrDefault();
                        var cityName = priAddr?.CityId > 0 ? cities.FirstOrDefault(ci => ci.CityId == priAddr.CityId)?.CityName : null;
                        var stateName = priAddr?.StateId > 0 ? states.FirstOrDefault(s => s.StateId == priAddr.StateId)?.StateName : null;

                        return new MatchedCustomerSummaryDto
                        {
                            CustomerId = c.CompanyId,
                            CustomerCode = c.CompanyCode,
                            CustomerName = !string.IsNullOrWhiteSpace(c.CustomerName) ? c.CustomerName : c.CompanyName,
                            CompanyName = c.CompanyName,
                            GSTIN = c.GSTIN,
                            PlantCode = priAddr?.PlantCode ?? c.PlantCode,
                            City = cityName,
                            State = stateName,
                            Pincode = priAddr?.Pincode ?? c.Pincode,
                            OwnerName = c.OwnerName,
                            ExistingAddressCount = custAddrs.Count
                        };
                    }).ToList();

                    return result;
                }
            }

            // 2. Possible Duplicate Match Check (Company Name + PIN Code)
            var targetName = !string.IsNullOrWhiteSpace(dto.CompanyName) ? dto.CompanyName : dto.CustomerName;
            var normalizedName = NormalizeCompanyName(targetName);
            var normalizedPin = NormalizePincode(dto.Pincode);

            if (!string.IsNullOrWhiteSpace(normalizedName) && !string.IsNullOrWhiteSpace(normalizedPin) && normalizedPin != "000000")
            {
                var allAddresses = (await _addressRepository.GetAll()).Where(a => !a.IsDeleted).ToList();
                var cities = (await _cityRepository.GetAll()).ToList();
                var states = (await _stateRepository.GetAll()).ToList();

                var namePinMatches = new List<CompanyModel>();

                foreach (var c in allCompanies)
                {
                    var cName = NormalizeCompanyName(c.CompanyName);
                    var custName = NormalizeCompanyName(c.CustomerName);
                    bool nameMatches = (!string.IsNullOrEmpty(cName) && cName == normalizedName) ||
                                      (!string.IsNullOrEmpty(custName) && custName == normalizedName);

                    if (nameMatches)
                    {
                        bool pinMatches = NormalizePincode(c.Pincode) == normalizedPin;
                        if (!pinMatches)
                        {
                            pinMatches = allAddresses.Any(a => a.CompanyId == c.CompanyId && NormalizePincode(a.Pincode) == normalizedPin);
                        }

                        if (pinMatches)
                        {
                            namePinMatches.Add(c);
                        }
                    }
                }

                if (namePinMatches.Any())
                {
                    result.IsDuplicate = true;
                    result.IsExactMatch = false;
                    result.IsPossibleMatch = true;
                    result.MatchType = "PossibleNamePinMatch";
                    result.Message = $"Possible duplicate: {namePinMatches.Count} existing customer(s) share a matching company name and PIN code ({dto.Pincode}).";

                    result.MatchedCustomers = namePinMatches.Select(c =>
                    {
                        var custAddrs = allAddresses.Where(a => a.CompanyId == c.CompanyId).ToList();
                        var priAddr = custAddrs.FirstOrDefault(a => a.IsPrimary) ?? custAddrs.FirstOrDefault();
                        var cityName = priAddr?.CityId > 0 ? cities.FirstOrDefault(ci => ci.CityId == priAddr.CityId)?.CityName : null;
                        var stateName = priAddr?.StateId > 0 ? states.FirstOrDefault(s => s.StateId == priAddr.StateId)?.StateName : null;

                        return new MatchedCustomerSummaryDto
                        {
                            CustomerId = c.CompanyId,
                            CustomerCode = c.CompanyCode,
                            CustomerName = !string.IsNullOrWhiteSpace(c.CustomerName) ? c.CustomerName : c.CompanyName,
                            CompanyName = c.CompanyName,
                            GSTIN = c.GSTIN,
                            PlantCode = priAddr?.PlantCode ?? c.PlantCode,
                            City = cityName,
                            State = stateName,
                            Pincode = priAddr?.Pincode ?? c.Pincode,
                            OwnerName = c.OwnerName,
                            ExistingAddressCount = custAddrs.Count
                        };
                    }).ToList();

                    return result;
                }
            }

            result.IsDuplicate = false;
            result.IsExactMatch = false;
            result.IsPossibleMatch = false;
            result.MatchType = "None";
            result.Message = "No duplicate customer found.";
            return result;
        }

        public async Task<CompanyAddressDto> AddCustomerAddressAsync(int customerId, CompanyAddressDto addressDto)
        {
            var customer = await _repository.GetByIdAsync(customerId);
            if (customer == null || customer.IsDeleted)
            {
                throw new InvalidOperationException($"Customer with ID {customerId} not found.");
            }

            var validCountries = (await _countryRepository.GetAll()).ToList();
            var validStates = (await _stateRepository.GetAll()).ToList();
            var validCities = (await _cityRepository.GetAll()).ToList();
            var employees = (await _employeeRepository.GetAll()).ToList();
            var validEmployeeIds = new HashSet<int>(employees.Where(e => !e.IsDeleted).Select(e => e.ID));

            var (defaultCountryId, defaultStateId, defaultCityId) = await EnsureDefaultLocationMastersAsync(validCountries, validStates, validCities);
            int defaultCreatedBy = validEmployeeIds.FirstOrDefault(id => id > 0);
            if (defaultCreatedBy <= 0) defaultCreatedBy = employees.FirstOrDefault()?.ID ?? 1;

            int cId = addressDto.CountryId > 0 && validCountries.Any(c => c.CountryId == addressDto.CountryId) ? addressDto.CountryId : defaultCountryId;
            int sId = addressDto.StateId > 0 && validStates.Any(s => s.StateId == addressDto.StateId) ? addressDto.StateId : defaultStateId;
            int cityId = addressDto.CityId > 0 && validCities.Any(c => c.CityId == addressDto.CityId) ? addressDto.CityId : defaultCityId;
            int createdBy = (addressDto.CreatedBy > 0 && validEmployeeIds.Contains(addressDto.CreatedBy)) ? addressDto.CreatedBy : defaultCreatedBy;

            if (addressDto.IsPrimary)
            {
                var existingAddresses = (await _addressRepository.FindByCondition(a => a.CompanyId == customerId && !a.IsDeleted)).ToList();
                foreach (var ea in existingAddresses.Where(a => a.IsPrimary))
                {
                    ea.IsPrimary = false;
                    await _addressRepository.Update(ea);
                }
            }

            var addressEntity = new CompanyAddressModel
            {
                CompanyId = customerId,
                AddressType = string.IsNullOrWhiteSpace(addressDto.AddressType) ? "Plant / Factory" : addressDto.AddressType,
                Address = addressDto.Address ?? string.Empty,
                LocationName = addressDto.LocationName,
                PlantCode = addressDto.PlantCode,
                IsBilling = addressDto.IsBilling,
                IsDelivery = addressDto.IsDelivery,
                CountryId = cId,
                StateId = sId,
                CityId = cityId,
                Pincode = string.IsNullOrWhiteSpace(addressDto.Pincode) ? "000000" : addressDto.Pincode.Trim(),
                IsPrimary = addressDto.IsPrimary,
                IsActive = true,
                IsDeleted = false,
                CreatedBy = createdBy,
                CreatedDate = DateTime.UtcNow
            };

            await _addressRepository.Create(addressEntity);
            addressDto.AddressId = addressEntity.AddressId;
            addressDto.CompanyId = customerId;
            return addressDto;
        }

        Task<bool> ICompanyService.DeleteCompanyAsync(int id)
        {
            return DeleteCustomerAsync(id);
        }

        private async Task NotifyCustomerCreatedAsync(CompanyModel entity)
        {
            try
            {
                var recipients = new HashSet<int>();
                if (entity.DirectorId.HasValue && entity.DirectorId.Value > 0)
                    recipients.Add(entity.DirectorId.Value);
                if (entity.BDEUserId.HasValue && entity.BDEUserId.Value > 0)
                    recipients.Add(entity.BDEUserId.Value);
                if (entity.SalesCoordinatorId.HasValue && entity.SalesCoordinatorId.Value > 0)
                    recipients.Add(entity.SalesCoordinatorId.Value);

                if (recipients.Count == 0)
                    return;

                var customerName = ResolveCustomerDisplayName(entity);
                var message = $"A new customer, {customerName}, has been assigned to you.";

                foreach (var recipientId in recipients)
                {
                    await SendCustomerNotificationSafeAsync(recipientId, message, entity.CompanyId);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send creation notifications for Customer {CustomerId}.", entity.CompanyId);
            }
        }

        private async Task NotifyCustomerUpdatedAsync(
            CompanyModel entity,
            List<EmployeeModel> employees,
            int? oldDirectorId,
            int? oldBdeUserId,
            int? oldSalesCoordinatorId,
            int? oldCustomerOwnerId,
            int? oldCompanyStatusId,
            bool oldIsActive)
        {
            try
            {
                var customerName = ResolveCustomerDisplayName(entity);

                // 1. Director Changed -> Newly assigned Director
                if (oldDirectorId != entity.DirectorId &&
                    entity.DirectorId.HasValue &&
                    entity.DirectorId.Value > 0)
                {
                    await SendCustomerNotificationSafeAsync(
                        entity.DirectorId.Value,
                        $"You have been assigned as the Director for {customerName}.",
                        entity.CompanyId);
                }

                // 2. Sales User Changed -> New and previous Sales User
                if (oldBdeUserId != entity.BDEUserId)
                {
                    if (entity.BDEUserId.HasValue && entity.BDEUserId.Value > 0)
                    {
                        await SendCustomerNotificationSafeAsync(
                            entity.BDEUserId.Value,
                            $"You have been assigned as the Sales User for {customerName}.",
                            entity.CompanyId);
                    }

                    if (oldBdeUserId.HasValue && oldBdeUserId.Value > 0)
                    {
                        var newSalesUserName = ResolveEmployeeName(employees, entity.BDEUserId);
                        var prevMsg = !string.IsNullOrWhiteSpace(newSalesUserName)
                            ? $"Sales User for {customerName} has been reassigned to {newSalesUserName}."
                            : $"You are no longer assigned as the Sales User for {customerName}.";

                        await SendCustomerNotificationSafeAsync(oldBdeUserId.Value, prevMsg, entity.CompanyId);
                    }
                }

                // 3. Sales Co-ordinator Changed -> New and previous Sales Co-ordinator
                if (oldSalesCoordinatorId != entity.SalesCoordinatorId)
                {
                    if (entity.SalesCoordinatorId.HasValue && entity.SalesCoordinatorId.Value > 0)
                    {
                        await SendCustomerNotificationSafeAsync(
                            entity.SalesCoordinatorId.Value,
                            $"You have been assigned as the Sales Co-ordinator for {customerName}.",
                            entity.CompanyId);
                    }

                    if (oldSalesCoordinatorId.HasValue && oldSalesCoordinatorId.Value > 0)
                    {
                        var newCoordName = !string.IsNullOrWhiteSpace(entity.SalesCoordinatorName)
                            ? entity.SalesCoordinatorName.Trim()
                            : ResolveEmployeeName(employees, entity.SalesCoordinatorId);

                        var prevMsg = !string.IsNullOrWhiteSpace(newCoordName)
                            ? $"Sales Co-ordinator for {customerName} has been reassigned to {newCoordName}."
                            : $"You are no longer assigned as the Sales Co-ordinator for {customerName}.";

                        await SendCustomerNotificationSafeAsync(oldSalesCoordinatorId.Value, prevMsg, entity.CompanyId);
                    }
                }

                // 4. Customer Owner Changed -> New Customer Owner
                if (oldCustomerOwnerId != entity.CustomerOwnerId &&
                    entity.CustomerOwnerId.HasValue &&
                    entity.CustomerOwnerId.Value > 0)
                {
                    await SendCustomerNotificationSafeAsync(
                        entity.CustomerOwnerId.Value,
                        $"You have been assigned as the Customer Owner for {customerName}.",
                        entity.CompanyId);
                }

                // 5. Customer Status Changed -> Assigned Director and Sales User (deduplicated)
                if (oldCompanyStatusId != entity.CompanyStatusId)
                {
                    var statusRecipients = new HashSet<int>();
                    if (entity.DirectorId.HasValue && entity.DirectorId.Value > 0)
                        statusRecipients.Add(entity.DirectorId.Value);
                    if (entity.BDEUserId.HasValue && entity.BDEUserId.Value > 0)
                        statusRecipients.Add(entity.BDEUserId.Value);

                    if (statusRecipients.Count > 0)
                    {
                        var statuses = (await _statusRepository.GetAll()).ToDictionary(s => s.CustomerStatusId, s => s.StatusName);
                        string oldStatusName = oldCompanyStatusId.HasValue && statuses.TryGetValue(oldCompanyStatusId.Value, out var oName)
                            ? oName
                            : "Unassigned";
                        string newStatusName = entity.CompanyStatusId.HasValue && statuses.TryGetValue(entity.CompanyStatusId.Value, out var nName)
                            ? nName
                            : "Updated";

                        var statusMsg = $"The status of {customerName} has been updated from {oldStatusName} to {newStatusName}.";
                        foreach (var recipientId in statusRecipients)
                        {
                            await SendCustomerNotificationSafeAsync(recipientId, statusMsg, entity.CompanyId);
                        }
                    }
                }

                // 6. Customer Deactivated / Reactivated -> Assigned Sales Team (deduplicated)
                if (oldIsActive != entity.IsActive)
                {
                    var teamRecipients = new HashSet<int>();
                    if (entity.DirectorId.HasValue && entity.DirectorId.Value > 0)
                        teamRecipients.Add(entity.DirectorId.Value);
                    if (entity.BDEUserId.HasValue && entity.BDEUserId.Value > 0)
                        teamRecipients.Add(entity.BDEUserId.Value);
                    if (entity.SalesCoordinatorId.HasValue && entity.SalesCoordinatorId.Value > 0)
                        teamRecipients.Add(entity.SalesCoordinatorId.Value);
                    if (entity.CustomerOwnerId.HasValue && entity.CustomerOwnerId.Value > 0)
                        teamRecipients.Add(entity.CustomerOwnerId.Value);

                    if (teamRecipients.Count > 0)
                    {
                        var activeMsg = entity.IsActive
                            ? $"{customerName} has been reactivated."
                            : $"{customerName} has been deactivated.";

                        foreach (var recipientId in teamRecipients)
                        {
                            await SendCustomerNotificationSafeAsync(recipientId, activeMsg, entity.CompanyId);
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send update notifications for Customer {CustomerId}.", entity.CompanyId);
            }
        }

        private static string ResolveCustomerDisplayName(CompanyModel entity)
        {
            if (!string.IsNullOrWhiteSpace(entity.CompanyName))
                return entity.CompanyName.Trim();
            if (!string.IsNullOrWhiteSpace(entity.CustomerName))
                return entity.CustomerName.Trim();
            return $"Customer #{entity.CompanyId}";
        }

        private static string ResolveEmployeeName(List<EmployeeModel> employees, int? employeeId)
        {
            if (!employeeId.HasValue || employeeId.Value <= 0)
                return string.Empty;

            var emp = employees.FirstOrDefault(e => e.ID == employeeId.Value && !e.IsDeleted);
            return emp != null ? $"{emp.FirstName} {emp.LastName}".Trim() : string.Empty;
        }

        private async Task SendCustomerNotificationSafeAsync(int employeeId, string message, int customerId)
        {
            try
            {
                await _notificationHelper.SendNotificationToEmployeeAsync(employeeId, message, "Customer", customerId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Notification delivery failed for Employee {EmployeeId} on Customer {CustomerId}.", employeeId, customerId);
            }
        }
#pragma warning restore CS0618
    }
}

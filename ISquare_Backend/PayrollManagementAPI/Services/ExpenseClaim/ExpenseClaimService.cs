using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using DocumentFormat.OpenXml.Vml.Office;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using MindAxis.DTO.ExpenseClaim;
using System.Security.Cryptography;
using System.Text;
using ExpenseClaimDetailModel = CompanyPlatform.Core.Models.HRMS.ExpenseClaimDetail;
using ExpenseClaimDocumentModel = CompanyPlatform.Core.Models.HRMS.ExpenseClaimDocument;
using ExpenseClaimModel = CompanyPlatform.Core.Models.HRMS.ExpenseClaim;

namespace PayrollManagementAPI.Services.ExpenseClaim
{
    public class ExpenseClaimService : IExpenseClaimService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<ExpenseClaimService> _logger;
        private readonly IWebHostEnvironment _environment;

        private const long MaxFileSize = 10 * 1024 * 1024;

        private static readonly string[] AllowedExtensions =
        {
            ".pdf", ".jpg", ".jpeg", ".png"
        };

        private static readonly string[] AllowedContentTypes =
        {
            "application/pdf",
            "image/jpeg",
            "image/png"
        };

        public ExpenseClaimService(
            ApplicationDBContext context,
            ILogger<ExpenseClaimService> logger,
            IWebHostEnvironment environment)
        {
            _context = context;
            _logger = logger;
            _environment = environment;
        }

        // =========================================================
        // GET ALL CLAIMS
        // =========================================================

        public async Task<IEnumerable<ExpenseClaimDto>> GetAllAsync()
        {
            var claims = await GetClaimQuery()
                .Where(c => !c.IsDeleted)
                .OrderByDescending(c => c.SubmittedDate)
                .ToListAsync();

            return claims.Select(MapToDto).ToList();
        }

        // =========================================================
        // GET LOGGED-IN EMPLOYEE CLAIMS
        // =========================================================

        public async Task<IEnumerable<ExpenseClaimDto>> GetMyClaimsAsync(
            int employeeId)
        {
            var claims = await GetClaimQuery()
                .Where(c =>
                    !c.IsDeleted &&
                    c.EmployeeID == employeeId)
                .OrderByDescending(c => c.SubmittedDate)
                .ToListAsync();

            return claims.Select(MapToDto).ToList();
        }

        // =========================================================
        // GET CLAIM BY ID
        // =========================================================

        public async Task<ExpenseClaimDto?> GetByIdAsync(int id)
        {
            var claim = await GetClaimQuery()
                .FirstOrDefaultAsync(c =>
                    c.ID == id &&
                    !c.IsDeleted);

            return claim == null ? null : MapToDto(claim);
        }

        // =========================================================
        // CREATE CLAIM
        // =========================================================

        public async Task<ExpenseClaimDto> CreateAsync(
            int employeeId,
            CreateExpenseClaimDto dto)
        {
            ValidateClaim(dto);

            var employee = await _context.Tbl_Employee
                .FirstOrDefaultAsync(e =>
                    e.ID == employeeId &&
                    e.IsActive &&
                    !e.IsDeleted);

            if (employee == null)
                throw new InvalidOperationException(
                    "Employee not found or inactive.");

            var claim = new ExpenseClaimModel
            {
                ClaimCode = GenerateClaimCode(),
                EmployeeID = employeeId,
                ClaimTitle = dto.ClaimTitle.Trim(),
                StartDate = dto.StartDate.Date,
                EndDate = dto.EndDate.Date,
                Purpose = dto.Purpose?.Trim(),
                Status = ExpenseClaimStatuses.Pending,
                SubmittedDate = DateTime.Now,
                CreatedBy = employeeId,
                CreatedDate = DateTime.Now,
                IsDeleted = false
            };

            foreach (var detailDto in dto.Details)
            {
                var expenseType = await GetValidExpenseTypeAsync(
                    detailDto.ExpenseTypeID);

                var detail = new ExpenseClaimDetailModel
                {
                    ExpenseTypeID = expenseType.Id,
                    ExpenseTypeNameSnapshot =
                        expenseType.ExpenseTypeName,
                    Amount = detailDto.Amount,
                    Remarks = detailDto.Remarks?.Trim(),
                    IsDeleted = false
                };

                claim.Details.Add(detail);
            }

            claim.TotalAmount = claim.Details.Sum(d => d.Amount);

            _context.ExpenseClaims.Add(claim);

            await _context.SaveChangesAsync();

            // Save documents after claim/detail IDs are generated.
            for (int i = 0; i < dto.Details.Count; i++)
            {
                var files = dto.Details[i].Files;

                if (files == null || files.Count == 0)
                    continue;

                var detail = claim.Details.ElementAt(i);

                await SaveDocumentsAsync(detail.ID, files);
            }

            await _context.SaveChangesAsync();

            _logger.LogInformation(
                "Expense Claim {ClaimCode} created for Employee {EmployeeId}",
                claim.ClaimCode,
                employeeId);

            var result = await GetByIdAsync(claim.ID);

            return result!;
        }

        // =========================================================
        // UPDATE CLAIM
        // =========================================================

        public async Task<ExpenseClaimDto?> UpdateAsync(
            int id,
            int employeeId,
            CreateExpenseClaimDto dto)
        {
            ValidateClaim(dto);

            var claim = await _context.ExpenseClaims
                .Include(c => c.Details)
                    .ThenInclude(d => d.Documents)
                .FirstOrDefaultAsync(c =>
                    c.ID == id &&
                    c.EmployeeID == employeeId &&
                    !c.IsDeleted);

            if (claim == null)
                return null;

            if (claim.Status != ExpenseClaimStatuses.Pending)
                throw new InvalidOperationException(
                    "Only pending claims can be updated.");

            ApplyRowVersion(claim, dto.RowVersionBase64);

            claim.ClaimTitle = dto.ClaimTitle.Trim();
            claim.StartDate = dto.StartDate.Date;
            claim.EndDate = dto.EndDate.Date;
            claim.Purpose = dto.Purpose?.Trim();
            claim.UpdatedBy = employeeId;
            claim.UpdatedDate = DateTime.Now;

            var detailIds = dto.Details
                .Where(d => d.ID.HasValue && d.ID.Value > 0)
                .Select(d => d.ID!.Value)
                .ToList();

            if (detailIds.Distinct().Count() != detailIds.Count)
                throw new ArgumentException(
                    "Duplicate expense detail IDs are not allowed.");

            var existingDetailIds = claim.Details
                .Where(d => !d.IsDeleted)
                .Select(d => d.ID)
                .ToHashSet();

            if (detailIds.Any(idValue =>
                !existingDetailIds.Contains(idValue)))
            {
                throw new InvalidOperationException(
                    "Invalid expense detail ID.");
            }

            var keepDocumentIds = dto.Details
                .SelectMany(d => d.KeepDocumentIds ?? new List<int>())
                .ToHashSet();

            var existingDocuments = claim.Details
                .SelectMany(d => d.Documents)
                .Where(d => !d.IsDeleted)
                .ToList();

            if (keepDocumentIds.Any(documentId =>
                !existingDocuments.Any(d => d.ID == documentId)))
            {
                throw new InvalidOperationException(
                    "Invalid document ID.");
            }

            var filesToDelete = existingDocuments
                .Where(d => !keepDocumentIds.Contains(d.ID))
                .Select(d => d.StoredRelativePath)
                .ToList();

            foreach (var document in existingDocuments)
            {
                if (!keepDocumentIds.Contains(document.ID))
                    document.IsDeleted = true;
            }

            foreach (var oldDetail in claim.Details
                .Where(d => !d.IsDeleted))
            {
                oldDetail.IsDeleted = true;
            }

            decimal totalAmount = 0;

            foreach (var detailDto in dto.Details)
            {
                var expenseType = await GetValidExpenseTypeAsync(
                    detailDto.ExpenseTypeID);

                ExpenseClaimDetailModel detail;

                if (detailDto.ID.HasValue &&
                    detailDto.ID.Value > 0)
                {
                    detail = claim.Details.First(d =>
                        d.ID == detailDto.ID.Value);

                    detail.IsDeleted = false;
                    detail.ExpenseTypeID = expenseType.Id;
                    detail.ExpenseTypeNameSnapshot =
                        expenseType.ExpenseTypeName;
                    detail.Amount = detailDto.Amount;
                    detail.Remarks = detailDto.Remarks?.Trim();
                }
                else
                {
                    detail = new ExpenseClaimDetailModel
                    {
                        ExpenseClaimID = claim.ID,
                        ExpenseTypeID = expenseType.Id,
                        ExpenseTypeNameSnapshot =
                            expenseType.ExpenseTypeName,
                        Amount = detailDto.Amount,
                        Remarks = detailDto.Remarks?.Trim(),
                        IsDeleted = false
                    };

                    claim.Details.Add(detail);
                }

                totalAmount += detail.Amount;
            }

            claim.TotalAmount = totalAmount;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw new InvalidOperationException(
                    "This claim was modified by another user. " +
                    "Refresh the claim and try again.");
            }

            // Upload new documents after detail records are saved.
            foreach (var detailDto in dto.Details)
            {
                if (detailDto.Files == null ||
                    detailDto.Files.Count == 0)
                    continue;

                ExpenseClaimDetailModel detail;

                if (detailDto.ID.HasValue &&
                    detailDto.ID.Value > 0)
                {
                    detail = claim.Details.First(d =>
                        d.ID == detailDto.ID.Value);
                }
                else
                {
                    detail = claim.Details
                        .Where(d =>
                            !d.IsDeleted &&
                            d.ExpenseTypeID == detailDto.ExpenseTypeID &&
                            d.Amount == detailDto.Amount)
                        .OrderByDescending(d => d.ID)
                        .First();
                }

                await SaveDocumentsAsync(
                    detail.ID,
                    detailDto.Files);
            }

            await _context.SaveChangesAsync();

            foreach (var relativePath in filesToDelete)
                DeletePhysicalFile(relativePath);

            _logger.LogInformation(
                "Expense Claim {ClaimId} updated.",
                id);

            return await GetByIdAsync(id);
        }

        // =========================================================
        // SOFT DELETE CLAIM
        // =========================================================

        public async Task<bool> DeleteAsync(
            int id,
            int employeeId)
        {
            var claim = await _context.ExpenseClaims
                .FirstOrDefaultAsync(c =>
                    c.ID == id &&
                    c.EmployeeID == employeeId &&
                    !c.IsDeleted);

            if (claim == null)
                return false;

            if (claim.Status != ExpenseClaimStatuses.Pending)
                throw new InvalidOperationException(
                    "Only pending claims can be deleted.");

            claim.IsDeleted = true;
            claim.UpdatedBy = employeeId;
            claim.UpdatedDate = DateTime.Now;

            await _context.SaveChangesAsync();

            _logger.LogInformation(
                "Expense Claim {ClaimId} soft deleted.",
                id);

            return true;
        }

        // =========================================================
        // APPROVE CLAIM
        // =========================================================

        public async Task<ExpenseClaimDto?> ApproveAsync(
            int id,
            int approverEmployeeId,
            string userId,
                string approvedByRole,

            ExpenseClaimDecisionDto dto)
        {
            var claim = await _context.ExpenseClaims
                .FirstOrDefaultAsync(c =>
                    c.ID == id &&
                    !c.IsDeleted);

            if (claim == null)
                return null;

            if (claim.Status != ExpenseClaimStatuses.Pending)
                throw new InvalidOperationException(
                    "Only pending claims can be approved.");

            ApplyRowVersion(claim, dto.RowVersionBase64);

            claim.Status = ExpenseClaimStatuses.Approved;
            claim.ApprovedByEmployeeID = approverEmployeeId;
            claim.ApprovedByUserID = userId;
            claim.ApprovedByRole = approvedByRole;
            claim.ApprovedDate = DateTime.Now;
            claim.ApprovalRemarks = dto.Remarks?.Trim();
            claim.UpdatedBy = approverEmployeeId;
            claim.UpdatedDate = DateTime.Now;

            await SaveWithConcurrencyHandlingAsync();

            _logger.LogInformation(
                "Expense Claim {ClaimId} approved by {EmployeeId}.",
                id,
                approverEmployeeId);

            return await GetByIdAsync(id);
        }

        // =========================================================
        // REJECT CLAIM
        // =========================================================

        public async Task<ExpenseClaimDto?> RejectAsync(
            int id,
            int approverEmployeeId,
            string userId,
                string rejectedByRole,

            ExpenseClaimDecisionDto dto)
        {
            var claim = await _context.ExpenseClaims
                .FirstOrDefaultAsync(c =>
                    c.ID == id &&
                    !c.IsDeleted);

            if (claim == null)
                return null;

            if (claim.Status != ExpenseClaimStatuses.Pending)
                throw new InvalidOperationException(
                    "Only pending claims can be rejected.");

            if (string.IsNullOrWhiteSpace(dto.Remarks))
                throw new ArgumentException(
                    "Rejection reason is required.");

            ApplyRowVersion(claim, dto.RowVersionBase64);

            claim.Status = ExpenseClaimStatuses.Rejected;
            claim.RejectedByEmployeeID = approverEmployeeId;
            claim.RejectedByUserID = userId;
            claim.RejectedByRole = rejectedByRole;
            claim.RejectedDate = DateTime.Now;
            claim.RejectionReason = dto.Remarks.Trim();
            claim.UpdatedBy = approverEmployeeId;
            claim.UpdatedDate = DateTime.Now;

            await SaveWithConcurrencyHandlingAsync();

            _logger.LogInformation(
                "Expense Claim {ClaimId} rejected by {EmployeeId}.",
                id,
                approverEmployeeId);

            return await GetByIdAsync(id);
        }

        // =========================================================
        // MARK CLAIM AS PAID
        // =========================================================

        public async Task<ExpenseClaimDto?> MarkAsPaidAsync(
    int id,
    int paidByEmployeeId,
    string userId,
    string paidByRole,
    PayExpenseClaimDto dto)
        {
            var claim = await _context.ExpenseClaims
                .FirstOrDefaultAsync(c =>
                    c.ID == id &&
                    !c.IsDeleted);

            if (claim == null)
                return null;

            if (claim.Status == ExpenseClaimStatuses.Paid)
            {
                if (!string.IsNullOrWhiteSpace(dto.IdempotencyKey) &&
                    claim.PaymentIdempotencyKey == dto.IdempotencyKey)
                {
                    return await GetByIdAsync(id);
                }

                throw new InvalidOperationException(
                    "This claim has already been paid.");
            }

            if (claim.Status != ExpenseClaimStatuses.Approved)
                throw new InvalidOperationException(
                    "Only approved claims can be marked as paid.");

            ApplyRowVersion(claim, dto.RowVersionBase64);

            if (!string.IsNullOrWhiteSpace(dto.IdempotencyKey))
            {
                var keyExists = await _context.ExpenseClaims
                    .AnyAsync(c =>
                        c.ID != id &&
                        !c.IsDeleted &&
                        c.PaymentIdempotencyKey ==
                            dto.IdempotencyKey);

                if (keyExists)
                    throw new InvalidOperationException(
                        "Payment idempotency key already exists.");
            }

            claim.Status = ExpenseClaimStatuses.Paid;
            claim.PaidByEmployeeID = paidByEmployeeId;
            claim.PaidByUserID = userId;
            claim.PaidByRole = paidByRole;
            claim.PaidDate = dto.PaymentDate.Date;
            claim.PaymentReference =
                dto.PaymentReference?.Trim();
            claim.PaymentRemarks =
                dto.PaymentRemarks?.Trim();
            claim.PaymentIdempotencyKey =
                dto.IdempotencyKey?.Trim();
            claim.UpdatedBy = paidByEmployeeId;
            claim.UpdatedDate = DateTime.Now;

            await SaveWithConcurrencyHandlingAsync();

            _logger.LogInformation(
                "Expense Claim {ClaimId} marked as paid.",
                id);

            return await GetByIdAsync(id);
        }

        // =========================================================
        // DASHBOARD SUMMARY
        // =========================================================

        public async Task<ExpenseClaimSummaryDto> GetSummaryAsync(
            int? employeeId = null)
        {
            var query = _context.ExpenseClaims
                .AsNoTracking()
                .Where(c => !c.IsDeleted);

            if (employeeId.HasValue)
            {
                query = query.Where(c =>
                    c.EmployeeID == employeeId.Value);
            }

            var claims = await query.ToListAsync();

            return new ExpenseClaimSummaryDto
            {
                TotalClaims = claims.Count,
                TotalAmount = claims.Sum(c => c.TotalAmount),

                PendingClaims = claims.Count(c =>
                    c.Status == ExpenseClaimStatuses.Pending),

                PendingAmount = claims
                    .Where(c =>
                        c.Status == ExpenseClaimStatuses.Pending)
                    .Sum(c => c.TotalAmount),

                ApprovedUnpaidClaims = claims.Count(c =>
                    c.Status == ExpenseClaimStatuses.Approved),

                ApprovedUnpaidAmount = claims
                    .Where(c =>
                        c.Status == ExpenseClaimStatuses.Approved)
                    .Sum(c => c.TotalAmount),

                PaidClaims = claims.Count(c =>
                    c.Status == ExpenseClaimStatuses.Paid),

                PaidAmount = claims
                    .Where(c =>
                        c.Status == ExpenseClaimStatuses.Paid)
                    .Sum(c => c.TotalAmount)
            };
        }

        // =========================================================
        // PAGINATION
        // =========================================================

        public async Task<ExpenseClaimPagedResultDto<ExpenseClaimDto>>
            GetPagedAsync(
                int pageNumber,
                int pageSize,
                int? employeeId = null,
                string? status = null)
        {
            pageNumber = Math.Max(1, pageNumber);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = GetClaimQuery()
                .Where(c => !c.IsDeleted);

            if (employeeId.HasValue)
            {
                query = query.Where(c =>
                    c.EmployeeID == employeeId.Value);
            }

            if (!string.IsNullOrWhiteSpace(status))
            {
                query = query.Where(c =>
                    c.Status == status.Trim());
            }

            var totalCount = await query.CountAsync();

            var claims = await query
                .OrderByDescending(c => c.SubmittedDate)
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return new ExpenseClaimPagedResultDto<ExpenseClaimDto>
            {
                Items = claims.Select(MapToDto).ToList(),
                TotalCount = totalCount,
                PageNumber = pageNumber,

                PageSize = pageSize
            };
        }

        // =========================================================
        // BULK APPROVE
        // =========================================================

        public async Task<bool> BulkApproveAsync(
    IEnumerable<int> claimIds,
    int approverEmployeeId,
    string userId,
    string approvedByRole)
        {
            var ids = claimIds.Distinct().ToList();

            if (ids.Count == 0)
                throw new ArgumentException(
                    "Select at least one claim.");

            var claims = await _context.ExpenseClaims
                .Where(c =>
                    ids.Contains(c.ID) &&
                    !c.IsDeleted)
                .ToListAsync();

            if (claims.Count != ids.Count)
                throw new InvalidOperationException(
                    "One or more claims were not found.");

            if (claims.Any(c =>
                c.Status != ExpenseClaimStatuses.Pending))
            {
                throw new InvalidOperationException(
                    "Only pending claims can be approved.");
            }

            foreach (var claim in claims)
            {
                claim.Status = ExpenseClaimStatuses.Approved;
                claim.ApprovedByEmployeeID = approverEmployeeId;
                claim.ApprovedByUserID = userId;
                claim.ApprovedByRole = approvedByRole;
                claim.ApprovedDate = DateTime.Now;
                claim.UpdatedBy = approverEmployeeId;
                claim.UpdatedDate = DateTime.Now;
            }

            await _context.SaveChangesAsync();

            return true;
        }

        // =========================================================
        // BULK REJECT
        // =========================================================

        public async Task<bool> BulkRejectAsync(
            IEnumerable<int> claimIds,
            int approverEmployeeId,
            string userId,
                string rejectedByRole,

            string reason)
        {
            if (string.IsNullOrWhiteSpace(reason))
                throw new ArgumentException(
                    "Rejection reason is required.");

            var ids = claimIds.Distinct().ToList();

            if (ids.Count == 0)
                throw new ArgumentException(
                    "Select at least one claim.");

            var claims = await _context.ExpenseClaims
                .Where(c =>
                    ids.Contains(c.ID) &&
                    !c.IsDeleted)
                .ToListAsync();

            if (claims.Count != ids.Count)
                throw new InvalidOperationException(
                    "One or more claims were not found.");

            if (claims.Any(c =>
                c.Status != ExpenseClaimStatuses.Pending))
            {
                throw new InvalidOperationException(
                    "Only pending claims can be rejected.");
            }

            foreach (var claim in claims)
            {
                claim.Status = ExpenseClaimStatuses.Rejected;
                claim.RejectedByEmployeeID = approverEmployeeId;
                claim.RejectedByUserID = userId;
                claim.RejectedByRole = rejectedByRole;
                claim.RejectedDate = DateTime.Now;
                claim.RejectionReason = reason.Trim();
                claim.UpdatedBy = approverEmployeeId;
                claim.UpdatedDate = DateTime.Now;
            }

            await _context.SaveChangesAsync();

            return true;
        }

        // =========================================================
        // COMMON QUERY
        // =========================================================

        private IQueryable<ExpenseClaimModel> GetClaimQuery()
        {
            return _context.ExpenseClaims
                .AsNoTracking()
                .Include(c => c.Employee)
                    .ThenInclude(e => e.Department)
                .Include(c => c.ApprovedByEmployee)
                .Include(c => c.RejectedByEmployee)
                .Include(c => c.PaidByEmployee)
                .Include(c => c.Details.Where(d => !d.IsDeleted))
                    .ThenInclude(d => d.ExpenseType)
                .Include(c => c.Details.Where(d => !d.IsDeleted))
                    .ThenInclude(d => d.Documents.Where(doc => !doc.IsDeleted));
        }

        // =========================================================
        // VALIDATE CLAIM
        // =========================================================

        private static void ValidateClaim(CreateExpenseClaimDto dto)
        {
            if (dto == null)
                throw new ArgumentNullException(nameof(dto));

            if (string.IsNullOrWhiteSpace(dto.ClaimTitle))
                throw new ArgumentException(
                    "Claim title is required.");

            if (dto.StartDate.Date > dto.EndDate.Date)
                throw new ArgumentException(
                    "Start date cannot be after end date.");

            if (dto.Details == null || dto.Details.Count == 0)
                throw new ArgumentException(
                    "At least one expense item is required.");

            foreach (var detail in dto.Details)
            {
                if (detail.ExpenseTypeID <= 0)
                    throw new ArgumentException(
                        "Please select a valid expense type.");

                if (detail.Amount <= 0)
                    throw new ArgumentException(
                        "Expense amount must be greater than zero.");
            }
        }

        // =========================================================
        // VALID EXPENSE TYPE
        // =========================================================

        private async Task<CompanyPlatform.Core.Models.HRMS.ExpenseType>
            GetValidExpenseTypeAsync(int expenseTypeId)
        {
            var expenseType = await _context.Tbl_ExpenseTypes
                .FirstOrDefaultAsync(e =>
                    e.Id == expenseTypeId &&
                    !e.IsDeleted);

            if (expenseType == null)
                throw new InvalidOperationException(
                    $"Expense type {expenseTypeId} not found.");

            return expenseType;
        }

        // =========================================================
        // GENERATE CLAIM CODE
        // =========================================================

        private static string GenerateClaimCode()
        {
            return $"EC-{DateTime.Now:yyyyMMddHHmmssfff}";
        }

        // =========================================================
        // SAVE DOCUMENTS
        // =========================================================

        private async Task SaveDocumentsAsync(
            int detailId,
            IEnumerable<Microsoft.AspNetCore.Http.IFormFile> files)
        {
            var uploadFolder = Path.Combine(
                _environment.WebRootPath ?? _environment.ContentRootPath,
                "uploads",
                "expenseclaims");

            Directory.CreateDirectory(uploadFolder);

            foreach (var file in files)
            {
                if (file == null || file.Length == 0)
                    continue;

                if (file.Length > MaxFileSize)
                    throw new InvalidOperationException(
                        "Each document must be 10 MB or smaller.");

                var extension = Path.GetExtension(file.FileName)
                    .ToLowerInvariant();

                if (!AllowedExtensions.Contains(extension))
                    throw new InvalidOperationException(
                        "Only PDF, JPG, JPEG and PNG files are allowed.");

                if (!AllowedContentTypes.Contains(
                    file.ContentType.ToLowerInvariant()))
                {
                    throw new InvalidOperationException(
                        "Invalid document content type.");
                }

                var storedFileName =
                    $"{Guid.NewGuid():N}{extension}";

                var physicalPath = Path.Combine(
                    uploadFolder,
                    storedFileName);

                await using (var stream = new FileStream(
                    physicalPath,
                    FileMode.CreateNew,
                    FileAccess.Write,
                    FileShare.None))
                {
                    await file.CopyToAsync(stream);
                }

                var document = new ExpenseClaimDocumentModel
                {
                    ExpenseClaimDetailID = detailId,
                    OriginalFileName = Path.GetFileName(file.FileName),
                    StoredRelativePath =
                        Path.Combine(
                            "uploads",
                            "expenseclaims",
                            storedFileName)
                        .Replace("\\", "/"),
                    ContentType = file.ContentType,
                    FileSizeBytes = file.Length,
                    UploadedDate = DateTime.Now,
                    IsDeleted = false
                };

                _context.ExpenseClaimDocuments.Add(document);
            }
        }

        // =========================================================
        // DELETE PHYSICAL FILE
        // =========================================================

        private void DeletePhysicalFile(string relativePath)
        {
            if (string.IsNullOrWhiteSpace(relativePath))
                return;

            var root = Path.GetFullPath(
                _environment.WebRootPath ??
                _environment.ContentRootPath);

            var fullPath = Path.GetFullPath(
                Path.Combine(
                    root,
                    relativePath.Replace(
                        '/',
                        Path.DirectorySeparatorChar)));

            if (!fullPath.StartsWith(
                root + Path.DirectorySeparatorChar,
                StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            if (File.Exists(fullPath))
                File.Delete(fullPath);
        }

        // =========================================================
        // APPLY ROW VERSION
        // =========================================================

        private void ApplyRowVersion(
            ExpenseClaimModel claim,
            string? rowVersionBase64)
        {
            if (string.IsNullOrWhiteSpace(rowVersionBase64))
                throw new ArgumentException(
                    "Concurrency token is required.");

            byte[] rowVersion;

            try
            {
                rowVersion = Convert.FromBase64String(
                    rowVersionBase64);
            }
            catch (FormatException)
            {
                throw new ArgumentException(
                    "Invalid concurrency token.");
            }

            if (rowVersion.Length == 0)
                throw new ArgumentException(
                    "Invalid concurrency token.");

            _context.Entry(claim)
                .Property(c => c.RowVersion)
                .OriginalValue = rowVersion;
        }

        // =========================================================
        // SAVE WITH CONCURRENCY HANDLING
        // =========================================================

        private async Task SaveWithConcurrencyHandlingAsync()
        {
            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw new InvalidOperationException(
                    "This claim was modified by another user. " +
                    "Refresh and try again.");
            }
        }

        // =========================================================
        // MAP ENTITY TO DTO
        // =========================================================

        private static ExpenseClaimDto MapToDto(
            ExpenseClaimModel entity)
        {
            return new ExpenseClaimDto
            {
                ID = entity.ID,
                ClaimCode = entity.ClaimCode,

                EmployeeID = entity.EmployeeID,

                EmployeeName = entity.Employee == null
                    ? string.Empty
                    : string.Join(" ",
                        new[]
                        {
                            entity.Employee.FirstName,
                            entity.Employee.MiddleName,
                            entity.Employee.LastName
                        }.Where(s => !string.IsNullOrWhiteSpace(s))),
                EmployeeCode = entity.Employee?.EmployeeCode
    ?? string.Empty,

                DepartmentName = entity.Employee?.Department?.DepartmentName
    ?? string.Empty,

                

                // DepartmentName is left null here because the
                // Department model's display property is not supplied.

                ClaimTitle = entity.ClaimTitle,
                StartDate = entity.StartDate,
                EndDate = entity.EndDate,
                Purpose = entity.Purpose,

                TotalAmount = entity.TotalAmount,
                Status = entity.Status,
                SubmittedDate = entity.SubmittedDate,

                ApprovedByEmployeeID =
                    entity.ApprovedByEmployeeID,

                ApprovedByName =
                    GetEmployeeName(entity.ApprovedByEmployee),
                ApprovedByRole = entity.ApprovedByRole,
                ApprovedDate = entity.ApprovedDate,
                ApprovalRemarks = entity.ApprovalRemarks,

                RejectedByEmployeeID =
                    entity.RejectedByEmployeeID,

                RejectedByName =
                    GetEmployeeName(entity.RejectedByEmployee),
                RejectedByRole = entity.RejectedByRole,

                RejectedDate = entity.RejectedDate,
                RejectionReason = entity.RejectionReason,

                PaidByEmployeeID = entity.PaidByEmployeeID,

                PaidByName =
    GetEmployeeName(entity.PaidByEmployee),

                PaidByRole = entity.PaidByRole,

                PaidDate = entity.PaidDate,
                PaymentReference = entity.PaymentReference,
                PaymentRemarks = entity.PaymentRemarks,

                RowVersionBase64 =
                    Convert.ToBase64String(
                        entity.RowVersion ?? Array.Empty<byte>()),

                CreatedDate = entity.CreatedDate,
                UpdatedDate = entity.UpdatedDate,
                IsDeleted = entity.IsDeleted,

                Details = entity.Details
                    .Where(d => !d.IsDeleted)
                    .Select(d => new ExpenseClaimDetailDto
                    {
                        ID = d.ID,
                        ExpenseClaimID = d.ExpenseClaimID,
                        ExpenseTypeID = d.ExpenseTypeID,

                        ExpenseTypeName =
                            d.ExpenseTypeNameSnapshot,

                        Amount = d.Amount,
                        Remarks = d.Remarks,

                        Documents = d.Documents
                            .Where(doc => !doc.IsDeleted)
                            .Select(doc =>
                                new ExpenseClaimDocumentDto
                                {
                                    ID = doc.ID,
                                    ExpenseClaimDetailID =
                                        doc.ExpenseClaimDetailID,

                                    OriginalFileName =
                                        doc.OriginalFileName,

                                    ContentType = doc.ContentType,
                                    FileSizeBytes = doc.FileSizeBytes,
                                    UploadedDate = doc.UploadedDate
                                })
                            .ToList()
                    })
                    .ToList()
            };
        }

        private static string? GetEmployeeName(
            CompanyPlatform.Core.Models.CRM.Employee.Employee? employee)
        {
            if (employee == null)
                return null;

            return string.Join(" ",
                new[]
                {
                    employee.FirstName,
                    employee.MiddleName,
                    employee.LastName
                }.Where(s => !string.IsNullOrWhiteSpace(s)));
        }

        public async Task<(string FilePath, string ContentType, string FileName)?>
     GetDocumentFileAsync(int documentId, int? employeeId = null)
        {
            var query = _context.ExpenseClaimDocuments
                .AsNoTracking()
                .Where(d => d.ID == documentId && !d.IsDeleted);

            if (employeeId.HasValue)
            {
                query = query.Where(d =>
                    d.ExpenseClaimDetail.ExpenseClaim.EmployeeID == employeeId.Value &&
                    !d.ExpenseClaimDetail.ExpenseClaim.IsDeleted);
            }

            var document = await query.FirstOrDefaultAsync();

            if (document == null)
                return null;

            var root = _environment.WebRootPath
                ?? _environment.ContentRootPath;

            var filePath = Path.GetFullPath(
                Path.Combine(
                    root,
                    document.StoredRelativePath.Replace(
                        '/',
                        Path.DirectorySeparatorChar)));

            if (!File.Exists(filePath))
                return null;

            return (
                filePath,
                document.ContentType,
                document.OriginalFileName
            );
        }
    }
}
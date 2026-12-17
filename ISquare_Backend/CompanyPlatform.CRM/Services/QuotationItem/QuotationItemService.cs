using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using CompanyPlatform.CRM.DTO.Quotation;
using CompanyPlatform.Core.Repository;
using CompanyPlatform.CRM.Services.Inventory;
using QuotationItemModel =
    CompanyPlatform.Core.Models.CRM.QuotationItem;

namespace CompanyPlatform.CRM.Services.Quotation
{
    public class QuotationItemService : IQuotationItemService
    {
        private readonly IRepositories<QuotationItemModel> _repository;
        private readonly ApplicationDBContext _context;
        private readonly IInventoryService _inventoryService;
        private readonly ILogger<QuotationItemService> _logger;

        public QuotationItemService(
            IRepositories<QuotationItemModel> repository,
            ApplicationDBContext context,
            IInventoryService inventoryService,
            ILogger<QuotationItemService> logger)
        {
            _repository = repository;
            _context = context;
            _inventoryService = inventoryService;
            _logger = logger;
        }

        private static bool IsReleasedStatus(string? status)
        {
            var s = (status ?? string.Empty).Trim();
            return s.Equals("Lost", StringComparison.OrdinalIgnoreCase) ||
                   s.Equals("Cancelled", StringComparison.OrdinalIgnoreCase);
        }

        private async Task<int?> ResolveProductIdAsync(int? productId, string? itemCode)
        {
            if (productId.HasValue && productId.Value > 0)
                return productId.Value;

            if (!string.IsNullOrWhiteSpace(itemCode))
            {
                var code = itemCode.Trim();
                var matched = await _context.Products
                    .AsNoTracking()
                    .Where(p => !p.IsDeleted && p.IsActive && p.ItemCode == code)
                    .Select(p => (int?)p.ProductId)
                    .FirstOrDefaultAsync();
                if (matched.HasValue && matched.Value > 0)
                    return matched.Value;
            }

            return null;
        }

        // CALCULATE LINE AMOUNTS
        private static void CalculateAmounts(QuotationItemModel item)
        {
            decimal grossAmount = item.Quantity * item.Rate;

            item.DiscountAmount = Math.Round(
                grossAmount * item.DiscountPercentage / 100m, 2);

            item.TaxableAmount = Math.Round(
                grossAmount - item.DiscountAmount, 2);

            item.TaxAmount = Math.Round(
                item.TaxableAmount * item.GSTRate / 100m, 2);

            item.LineTotal = Math.Round(
                item.TaxableAmount + item.TaxAmount, 2);
        }

        // MAP ENTITY TO DTO
        private static QuotationItemDto MapToDto(
            QuotationItemModel item)
        {
            return new QuotationItemDto
            {
                QuotationItemId = item.QuotationItemId,
                QuotationId = item.QuotationId,
                ProductId = item.ProductId,
                ParentQuotationItemId = item.ParentQuotationItemId,
                IsAccessory = item.IsAccessory,
                ItemCode = item.ItemCode,
                ItemName = item.ItemName,
                Brand = item.Brand,
                Specification = item.Specification,
                Quantity = item.Quantity,
                UnitOfMeasurementId = item.UnitOfMeasurementId,
                Rate = item.Rate,
                DiscountPercentage = item.DiscountPercentage,
                DiscountAmount = item.DiscountAmount,
                GSTRate = item.GSTRate,
                TaxableAmount = item.TaxableAmount,
                TaxAmount = item.TaxAmount,
                LineTotal = item.LineTotal,
                DisplayOrder = item.DisplayOrder,
                IsActive = item.IsActive,
                IsDeleted = item.IsDeleted
            };
        }

        // GET ALL
        public async Task<IEnumerable<QuotationItemDto>> GetAllAsync()
        {
            _logger.LogInformation("Fetching quotation items.");

            var items = await _repository.GetAll();

            return items
                .Where(x => !x.IsDeleted)
                .OrderBy(x => x.QuotationId)
                .ThenBy(x => x.DisplayOrder)
                .Select(MapToDto)
                .ToList();
        }

        // GET ITEMS BY QUOTATION
        public async Task<IEnumerable<QuotationItemDto>>
            GetByQuotationIdAsync(int quotationId)
        {
            _logger.LogInformation(
                "Fetching items for quotation {QuotationId}",
                quotationId);

            var items = await _repository.GetAll();

            return items
                .Where(x =>
                    x.QuotationId == quotationId &&
                    !x.IsDeleted)
                .OrderBy(x => x.DisplayOrder)
                .ThenBy(x => x.QuotationItemId)
                .Select(MapToDto)
                .ToList();
        }

        // GET BY ID
        public async Task<QuotationItemDto?> GetByIdAsync(int id)
        {
            _logger.LogInformation(
                "Fetching quotation item {QuotationItemId}", id);

            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return null;

            return MapToDto(item);
        }

        // CREATE
        public async Task<QuotationItemDto> CreateAsync(
            QuotationItemDto dto)
        {
            _logger.LogInformation(
                "Creating quotation item for quotation {QuotationId}",
                dto.QuotationId);

            ValidateItem(dto);

            // Validate the parent item when creating an accessory.
            if (dto.IsAccessory)
            {
                if (!dto.ParentQuotationItemId.HasValue)
                {
                    throw new ArgumentException(
                        "An accessory must have a parent quotation item.");
                }

                var parent = await _repository.GetByIdAsync(
                    dto.ParentQuotationItemId.Value);

                if (parent == null ||
                    parent.IsDeleted ||
                    parent.QuotationId != dto.QuotationId ||
                    parent.IsAccessory)
                {
                    throw new ArgumentException(
                        "The parent must be an active main product " +
                        "from the same quotation.");
                }
            }
            else if (dto.ParentQuotationItemId.HasValue)
            {
                throw new ArgumentException(
                    "A main product cannot have a parent quotation item.");
            }

            var quotation = await _context.Quotations
                .AsNoTracking()
                .FirstOrDefaultAsync(q => q.QuotationId == dto.QuotationId && !q.IsDeleted);

            int? resolvedProductId = await ResolveProductIdAsync(dto.ProductId, dto.ItemCode);

            var item = new QuotationItemModel
            {
                QuotationId = dto.QuotationId,
                ProductId = resolvedProductId ?? dto.ProductId,
                ParentQuotationItemId = dto.ParentQuotationItemId,
                IsAccessory = dto.IsAccessory,
                ItemCode = dto.ItemCode,
                ItemName = dto.ItemName,
                Brand = dto.Brand,
                Specification = dto.Specification,
                Quantity = dto.Quantity,
                UnitOfMeasurementId = dto.UnitOfMeasurementId,
                Rate = dto.Rate,
                DiscountPercentage = dto.DiscountPercentage,
                GSTRate = dto.GSTRate,
                DisplayOrder = dto.DisplayOrder,
                IsActive = true,
                IsDeleted = false,
                CreatedAt = DateTime.UtcNow
            };

            CalculateAmounts(item);

            int qty = (int)Math.Round(item.Quantity, MidpointRounding.AwayFromZero);
            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                if (resolvedProductId.HasValue && qty > 0 && quotation != null && !IsReleasedStatus(quotation.Status))
                {
                    await _inventoryService.ApplyQuotationStockMovementAsync(
                        resolvedProductId.Value,
                        -qty,
                        item.QuotationId,
                        quotation.QuotationNumber,
                        "Quotation Stock Out",
                        $"Stock deducted for Quotation {quotation.QuotationNumber}",
                        throwIfInsufficient: true);
                }

                await _repository.Create(item);
                await transaction.CommitAsync();
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }

            return MapToDto(item);
        }

        // UPDATE
        public async Task<bool> UpdateAsync(
            int id, QuotationItemDto dto)
        {
            _logger.LogInformation(
                "Updating quotation item {QuotationItemId}", id);

            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return false;

            // Keep the quotation and parent relationship unchanged here.
            // Use a dedicated operation to move items between quotations.
            if (dto.QuotationId != item.QuotationId ||
                dto.IsAccessory != item.IsAccessory ||
                dto.ParentQuotationItemId != item.ParentQuotationItemId)
            {
                throw new ArgumentException(
                    "Quotation and parent relationships cannot be changed " +
                    "through this update endpoint.");
            }

            ValidateItem(dto);

            var quotation = await _context.Quotations
                .AsNoTracking()
                .FirstOrDefaultAsync(q => q.QuotationId == item.QuotationId && !q.IsDeleted);

            int? oldProductId = await ResolveProductIdAsync(item.ProductId, item.ItemCode);
            int oldQty = (int)Math.Round(item.Quantity, MidpointRounding.AwayFromZero);
            int? newProductId = await ResolveProductIdAsync(dto.ProductId, dto.ItemCode);
            int newQty = (int)Math.Round(dto.Quantity, MidpointRounding.AwayFromZero);

            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                if (quotation != null && !IsReleasedStatus(quotation.Status))
                {
                    if (oldProductId == newProductId)
                    {
                        if (newProductId.HasValue && oldQty != newQty)
                        {
                            int delta = oldQty - newQty;
                            await _inventoryService.ApplyQuotationStockMovementAsync(
                                newProductId.Value,
                                delta,
                                item.QuotationId,
                                quotation.QuotationNumber,
                                delta < 0 ? "Quotation Stock Out" : "Quotation Stock In",
                                delta < 0
                                    ? $"Quantity increased in Quotation {quotation.QuotationNumber}"
                                    : $"Quantity reduced in Quotation {quotation.QuotationNumber}",
                                throwIfInsufficient: delta < 0);
                        }
                    }
                    else
                    {
                        if (oldProductId.HasValue && oldQty > 0)
                        {
                            await _inventoryService.ApplyQuotationStockMovementAsync(
                                oldProductId.Value,
                                oldQty,
                                item.QuotationId,
                                quotation.QuotationNumber,
                                "Quotation Stock In",
                                $"Product replaced in Quotation {quotation.QuotationNumber}",
                                throwIfInsufficient: false);
                        }
                        if (newProductId.HasValue && newQty > 0)
                        {
                            await _inventoryService.ApplyQuotationStockMovementAsync(
                                newProductId.Value,
                                -newQty,
                                item.QuotationId,
                                quotation.QuotationNumber,
                                "Quotation Stock Out",
                                $"Product added in Quotation {quotation.QuotationNumber}",
                                throwIfInsufficient: true);
                        }
                    }
                }

                item.ProductId = newProductId ?? dto.ProductId;
                item.ItemCode = dto.ItemCode;
                item.ItemName = dto.ItemName;
                item.Brand = dto.Brand;
                item.Specification = dto.Specification;
                item.Quantity = dto.Quantity;
                item.UnitOfMeasurementId = dto.UnitOfMeasurementId;
                item.Rate = dto.Rate;
                item.DiscountPercentage = dto.DiscountPercentage;
                item.GSTRate = dto.GSTRate;
                item.DisplayOrder = dto.DisplayOrder;
                item.IsActive = dto.IsActive;
                item.UpdatedAt = DateTime.UtcNow;

                CalculateAmounts(item);

                await _repository.Update(item);
                await transaction.CommitAsync();
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }

            return true;
        }

        // DELETE - SOFT DELETE
        public async Task<bool> DeleteAsync(int id)
        {
            _logger.LogInformation(
                "Deleting quotation item {QuotationItemId}", id);

            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return false;

            var items = await _repository.GetAll();

            // Prevent deleting a product while it still has active accessories.
            bool hasAccessories = items.Any(x =>
                x.ParentQuotationItemId == id &&
                !x.IsDeleted);

            if (!item.IsAccessory && hasAccessories)
            {
                throw new InvalidOperationException(
                    "Delete or reassign the accessories before deleting " +
                    "the main product.");
            }

            int? resolvedProductId = await ResolveProductIdAsync(item.ProductId, item.ItemCode);
            int qty = (int)Math.Round(item.Quantity, MidpointRounding.AwayFromZero);
            var quotation = await _context.Quotations
                .AsNoTracking()
                .FirstOrDefaultAsync(q => q.QuotationId == item.QuotationId && !q.IsDeleted);

            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                item.IsDeleted = true;
                item.IsActive = false;
                item.UpdatedAt = DateTime.UtcNow;

                await _repository.Update(item);

                if (resolvedProductId.HasValue && qty > 0 && quotation != null && !IsReleasedStatus(quotation.Status))
                {
                    await _inventoryService.ApplyQuotationStockMovementAsync(
                        resolvedProductId.Value,
                        qty,
                        item.QuotationId,
                        quotation.QuotationNumber,
                        "Quotation Stock In",
                        $"Item removed from Quotation {quotation.QuotationNumber}",
                        throwIfInsufficient: false);
                }

                await transaction.CommitAsync();
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }

            return true;
        }

        // VALIDATION
        private static void ValidateItem(QuotationItemDto dto)
        {
            if (dto.QuotationId <= 0)
                throw new ArgumentException("QuotationId is required.");

            if (string.IsNullOrWhiteSpace(dto.ItemName))
                throw new ArgumentException("ItemName is required.");

            if (dto.Quantity <= 0)
                throw new ArgumentException(
                    "Quantity must be greater than zero.");

            if (dto.Rate < 0)
                throw new ArgumentException(
                    "Rate cannot be negative.");

            if (dto.DiscountPercentage < 0 ||
                dto.DiscountPercentage > 100)
                throw new ArgumentException(
                    "Discount percentage must be between 0 and 100.");

            if (dto.GSTRate < 0 || dto.GSTRate > 100)
                throw new ArgumentException(
                    "GST rate must be between 0 and 100.");
        }
    }
}
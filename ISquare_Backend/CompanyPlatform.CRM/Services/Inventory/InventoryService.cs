using System.Collections.Concurrent;
using System.Data;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.CRM.DTO.Inventory;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace CompanyPlatform.CRM.Services.Inventory
{
    public class InventoryService : IInventoryService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<InventoryService> _logger;
        private static readonly SemaphoreSlim _stockLock = new(1, 1);
        private static readonly ConcurrentDictionary<string, (DateTime ExpiresAt, InventoryActionResultDto Result)> _recentRequests = new();

        public InventoryService(ApplicationDBContext context, ILogger<InventoryService> logger)
        {
            _context = context;
            _logger = logger;
        }

        private static bool TryGetCachedRequest(string? clientRequestId, out InventoryActionResultDto? cached)
        {
            cached = null;
            if (string.IsNullOrWhiteSpace(clientRequestId))
                return false;

            DateTime now = DateTime.UtcNow;
            foreach (var kvp in _recentRequests)
            {
                if (kvp.Value.ExpiresAt <= now)
                    _recentRequests.TryRemove(kvp.Key, out _);
            }

            if (_recentRequests.TryGetValue(clientRequestId.Trim(), out var entry) && entry.ExpiresAt > now)
            {
                cached = entry.Result;
                return true;
            }
            return false;
        }

        private static void CacheRequestResult(string? clientRequestId, InventoryActionResultDto result)
        {
            if (string.IsNullOrWhiteSpace(clientRequestId))
                return;

            _recentRequests[clientRequestId.Trim()] = (DateTime.UtcNow.AddMinutes(2), result);
        }

        private async Task AcquireProductDbLockAsync(int productId)
        {
            if (_context.Database.IsRelational())
            {
                string lockResource = $"Inventory_Product_{productId}";
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"EXEC sp_getapplock @Resource = {lockResource}, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000");
            }
        }

        private static string ComputeStockStatus(bool trackStock, int currentStock, int? minStock)
        {
            if (!trackStock) return "Not Tracked";
            if (currentStock <= 0) return "Out of Stock";
            if (minStock.HasValue && currentStock <= minStock.Value) return "Low Stock";
            return "In Stock";
        }

        public async Task<IEnumerable<InventorySummaryDto>> GetSummaryAsync(string? statusFilter = null)
        {
            var products = await _context.Products
                .AsNoTracking()
                .Where(p => !p.IsDeleted && p.IsActive)
                .OrderBy(p => p.ProductName)
                .ToListAsync();

            var list = products.Select(p =>
            {
                int current = p.Stock ?? 0;
                return new InventorySummaryDto
                {
                    ProductId = p.ProductId,
                    ItemCode = p.ItemCode,
                    ProductName = p.ProductName,
                    Brand = p.Brand,
                    StandardRate = p.StandardRate,
                    PurchaseRate = p.PurchaseRate,
                    CurrentStock = current,
                    MinStock = p.MinStock,
                    TrackStock = p.TrackStock,
                    StockStatus = ComputeStockStatus(p.TrackStock, current, p.MinStock),
                    IsActive = p.IsActive
                };
            }).ToList();

            if (!string.IsNullOrWhiteSpace(statusFilter) &&
                !statusFilter.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                list = list
                    .Where(x => x.StockStatus.Equals(statusFilter.Trim(), StringComparison.OrdinalIgnoreCase))
                    .ToList();
            }

            return list;
        }

        public async Task<IEnumerable<InventoryTransactionDto>> GetTransactionsAsync(int? productId = null)
        {
            var query = _context.InventoryTransactions
                .AsNoTracking()
                .Include(t => t.Product)
                .Where(t => !t.IsDeleted);

            if (productId.HasValue && productId.Value > 0)
            {
                query = query.Where(t => t.ProductId == productId.Value);
            }

            var rows = await query
                .OrderByDescending(t => t.CreatedAt)
                .ThenByDescending(t => t.TransactionId)
                .Select(t => new InventoryTransactionDto
                {
                    TransactionId = t.TransactionId,
                    ProductId = t.ProductId,
                    ItemCode = t.Product != null ? t.Product.ItemCode : string.Empty,
                    ProductName = t.Product != null ? t.Product.ProductName : string.Empty,
                    TransactionType = t.TransactionType,
                    Quantity = t.Quantity,
                    PreviousStock = t.PreviousStock,
                    NewStock = t.NewStock,
                    ReferenceNo = t.ReferenceNo,
                    QuotationId = t.QuotationId,
                    InvoiceId = t.InvoiceId,
                    Remarks = t.Remarks,
                    CreatedBy = t.CreatedBy,
                    CreatedByName = t.CreatedByName,
                    CreatedAt = t.CreatedAt
                })
                .ToListAsync();

            foreach (var row in rows)
            {
                if (row.CreatedAt.Kind == DateTimeKind.Unspecified)
                    row.CreatedAt = DateTime.SpecifyKind(row.CreatedAt, DateTimeKind.Utc);
            }

            return rows;
        }

        public async Task<IEnumerable<InventoryScrapDto>> GetScrapHistoryAsync(int? productId = null)
        {
            var query = _context.InventoryScraps
                .AsNoTracking()
                .Include(s => s.Product)
                .Where(s => !s.IsDeleted);

            if (productId.HasValue && productId.Value > 0)
            {
                query = query.Where(s => s.ProductId == productId.Value);
            }

            var rows = await query
                .OrderByDescending(s => s.ScrappedAt)
                .ThenByDescending(s => s.ScrapId)
                .Select(s => new InventoryScrapDto
                {
                    ScrapId = s.ScrapId,
                    ProductId = s.ProductId,
                    ItemCode = s.Product != null ? s.Product.ItemCode : string.Empty,
                    ProductName = s.Product != null ? s.Product.ProductName : string.Empty,
                    Quantity = s.Quantity,
                    PreviousStock = s.PreviousStock,
                    NewStock = s.NewStock,
                    Reason = s.Reason,
                    ScrappedBy = s.ScrappedBy,
                    ScrappedByName = s.ScrappedByName,
                    ScrappedAt = s.ScrappedAt
                })
                .ToListAsync();

            foreach (var row in rows)
            {
                if (row.ScrappedAt.Kind == DateTimeKind.Unspecified)
                    row.ScrappedAt = DateTime.SpecifyKind(row.ScrappedAt, DateTimeKind.Utc);
            }

            return rows;
        }

        public async Task<InventoryActionResultDto> AdjustStockAsync(InventoryAdjustRequestDto dto, int? userId, string? userName)
        {
            if (dto.ProductId <= 0)
                throw new ArgumentException("Valid ProductId is required.");

            if (dto.Quantity <= 0)
                throw new ArgumentException("Adjustment quantity must be greater than zero.");

            string normAction = (dto.ActionType ?? string.Empty).Trim().Replace(" ", "").ToLowerInvariant();
            bool isStockIn;
            if (normAction == "stockin")
                isStockIn = true;
            else if (normAction == "stockout")
                isStockIn = false;
            else
                throw new ArgumentException("ActionType must be StockIn or StockOut.");

            await _stockLock.WaitAsync();
            try
            {
                if (TryGetCachedRequest(dto.ClientRequestId, out var existingResult) && existingResult != null)
                {
                    return existingResult;
                }

                await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
                await AcquireProductDbLockAsync(dto.ProductId);

                var product = await _context.Products
                    .FirstOrDefaultAsync(p => p.ProductId == dto.ProductId && !p.IsDeleted && p.IsActive);

                if (product == null)
                    throw new KeyNotFoundException("Product not found or inactive.");

                if (!product.TrackStock)
                    throw new InvalidOperationException("Stock tracking is disabled for this product.");

                int previousStock = product.Stock ?? 0;
                if (!isStockIn && dto.Quantity > previousStock)
                    throw new InvalidOperationException($"Insufficient stock. Available quantity is {previousStock}.");

                int newStock;
                try
                {
                    newStock = isStockIn
                        ? checked(previousStock + dto.Quantity)
                        : checked(previousStock - dto.Quantity);
                }
                catch (OverflowException)
                {
                    throw new ArgumentException("Adjusted stock exceeds the maximum allowed quantity limit.");
                }

                product.Stock = newStock;

                _context.InventoryTransactions.Add(new InventoryTransaction
                {
                    ProductId = product.ProductId,
                    TransactionType = isStockIn ? "Manual Stock In" : "Manual Stock Out",
                    Quantity = dto.Quantity,
                    PreviousStock = previousStock,
                    NewStock = newStock,
                    ReferenceNo = string.IsNullOrWhiteSpace(dto.ReferenceNo) ? "Manual" : dto.ReferenceNo.Trim(),
                    Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim(),
                    CreatedBy = userId,
                    CreatedByName = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim(),
                    CreatedAt = DateTime.UtcNow,
                    IsDeleted = false
                });

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                _logger.LogInformation(
                    "Stock adjusted for Product {ProductId} ({Action}): {Prev} -> {Next}",
                    product.ProductId, isStockIn ? "StockIn" : "StockOut", previousStock, newStock);

                var result = new InventoryActionResultDto
                {
                    Success = true,
                    Message = isStockIn
                        ? "Stock increased successfully."
                        : "Stock deducted successfully.",
                    ProductId = product.ProductId,
                    NewStock = newStock
                };
                CacheRequestResult(dto.ClientRequestId, result);
                return result;
            }
            finally
            {
                _stockLock.Release();
            }
        }

        public async Task<InventoryActionResultDto> ScrapStockAsync(InventoryScrapRequestDto dto, int? userId, string? userName)
        {
            if (dto.ProductId <= 0)
                throw new ArgumentException("Valid ProductId is required.");

            if (dto.Quantity <= 0)
                throw new ArgumentException("Scrap quantity must be greater than zero.");

            if (string.IsNullOrWhiteSpace(dto.Reason))
                throw new ArgumentException("Reason for scrapping is required.");

            await _stockLock.WaitAsync();
            try
            {
                if (TryGetCachedRequest(dto.ClientRequestId, out var existingResult) && existingResult != null)
                {
                    return existingResult;
                }

                await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
                await AcquireProductDbLockAsync(dto.ProductId);

                var product = await _context.Products
                    .FirstOrDefaultAsync(p => p.ProductId == dto.ProductId && !p.IsDeleted && p.IsActive);

                if (product == null)
                    throw new KeyNotFoundException("Product not found or inactive.");

                if (!product.TrackStock)
                    throw new InvalidOperationException("Stock tracking is disabled for this product.");

                int previousStock = product.Stock ?? 0;
                if (dto.Quantity > previousStock)
                    throw new InvalidOperationException($"Insufficient stock to scrap. Available quantity is {previousStock}.");

                int newStock = checked(previousStock - dto.Quantity);
                string cleanReason = dto.Reason.Trim();
                DateTime now = DateTime.UtcNow;
                string? cleanUser = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim();

                product.Stock = newStock;

                _context.InventoryScraps.Add(new InventoryScrap
                {
                    ProductId = product.ProductId,
                    Quantity = dto.Quantity,
                    PreviousStock = previousStock,
                    NewStock = newStock,
                    Reason = cleanReason,
                    ScrappedBy = userId,
                    ScrappedByName = cleanUser,
                    ScrappedAt = now,
                    IsDeleted = false
                });

                _context.InventoryTransactions.Add(new InventoryTransaction
                {
                    ProductId = product.ProductId,
                    TransactionType = "Scrap",
                    Quantity = dto.Quantity,
                    PreviousStock = previousStock,
                    NewStock = newStock,
                    ReferenceNo = "Scrap",
                    Remarks = cleanReason,
                    CreatedBy = userId,
                    CreatedByName = cleanUser,
                    CreatedAt = now,
                    IsDeleted = false
                });

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                _logger.LogInformation(
                    "Stock scrapped for Product {ProductId}: Qty={Qty}, {Prev} -> {Next}",
                    product.ProductId, dto.Quantity, previousStock, newStock);

                var result = new InventoryActionResultDto
                {
                    Success = true,
                    Message = "Stock scrapped successfully.",
                    ProductId = product.ProductId,
                    NewStock = newStock
                };
                CacheRequestResult(dto.ClientRequestId, result);
                return result;
            }
            finally
            {
                _stockLock.Release();
            }
        }

        public async Task ApplyQuotationStockMovementAsync(
            int productId,
            int quantityDelta,
            int quotationId,
            string? quotationNumber,
            string transactionType,
            string remarks,
            bool throwIfInsufficient = true)
        {
            if (productId <= 0 || quantityDelta == 0)
                return;

            await _stockLock.WaitAsync();
            try
            {
                bool ownsTransaction = _context.Database.CurrentTransaction == null;
                var transaction = ownsTransaction
                    ? await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable)
                    : null;

                try
                {
                    await AcquireProductDbLockAsync(productId);

                    var product = await _context.Products
                        .FirstOrDefaultAsync(p => p.ProductId == productId && !p.IsDeleted && p.IsActive);

                    if (product == null || !product.TrackStock)
                    {
                        if (transaction != null)
                        {
                            await transaction.DisposeAsync();
                        }
                        return;
                    }

                    int previousStock = product.Stock ?? 0;
                    int requestedAbs = Math.Abs(quantityDelta);

                    if (quantityDelta < 0 && throwIfInsufficient && requestedAbs > previousStock)
                    {
                        throw new InvalidOperationException(
                            $"Insufficient stock for '{product.ProductName}'. Available: {previousStock}, Requested: {requestedAbs}.");
                    }

                    int newStock;
                    try
                    {
                        newStock = checked(previousStock + quantityDelta);
                    }
                    catch (OverflowException)
                    {
                        throw new ArgumentException("Stock calculation exceeds the maximum allowed limit.");
                    }

                    if (!throwIfInsufficient && newStock < 0)
                        newStock = 0;

                    product.Stock = newStock;

                    _context.InventoryTransactions.Add(new InventoryTransaction
                    {
                        ProductId = product.ProductId,
                        TransactionType = transactionType,
                        Quantity = requestedAbs,
                        PreviousStock = previousStock,
                        NewStock = newStock,
                        ReferenceNo = string.IsNullOrWhiteSpace(quotationNumber)
                            ? $"QT-{quotationId}"
                            : quotationNumber.Trim(),
                        QuotationId = quotationId,
                        Remarks = string.IsNullOrWhiteSpace(remarks) ? null : remarks.Trim(),
                        CreatedAt = DateTime.UtcNow,
                        IsDeleted = false
                    });

                    await _context.SaveChangesAsync();

                    if (transaction != null)
                    {
                        await transaction.CommitAsync();
                        await transaction.DisposeAsync();
                    }

                    _logger.LogInformation(
                        "Quotation stock movement ({Type}) for Product {ProductId}, Quotation {QuotationId}: {Prev} -> {Next}",
                        transactionType, product.ProductId, quotationId, previousStock, newStock);
                }
                catch
                {
                    if (transaction != null)
                    {
                        await transaction.RollbackAsync();
                        await transaction.DisposeAsync();
                    }
                    throw;
                }
            }
            finally
            {
                _stockLock.Release();
            }
        }
    }
}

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

        private async Task<Dictionary<int, int>> GetIncomingStockMapAsync()
        {
            var rows = await _context.PurchaseOrderItems
                .AsNoTracking()
                .Where(i =>
                    i.PurchaseOrder != null &&
                    !i.PurchaseOrder.IsDeleted &&
                    (i.PurchaseOrder.Status == "Ordered" || i.PurchaseOrder.Status == "Partially Received") &&
                    i.OrderedQty > i.ReceivedQty)
                .Select(i => new { i.ProductId, Pending = i.OrderedQty - i.ReceivedQty })
                .ToListAsync();

            return rows
                .GroupBy(x => x.ProductId)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Pending));
        }

        private static string ComputeStockStatus(bool trackStock, int currentStock, int? minStock)
        {
            if (!trackStock) return "Not Tracked";
            if (currentStock <= 0) return "Out of Stock";
            if (minStock.HasValue && currentStock <= minStock.Value) return "Low Stock";
            return "In Stock";
        }

        public async Task<IEnumerable<InventorySummaryDto>> GetSummaryAsync(
            string? statusFilter = null,
            int? sectorId = null,
            int? categoryId = null,
            string? brand = null,
            string? model = null,
            string? size = null,
            string? search = null)
        {
            var query = _context.Products
                .AsNoTracking()
                .Include(p => p.Category!)
                    .ThenInclude(c => c.Sector)
                .Where(p => !p.IsDeleted && p.IsActive);

            if (sectorId.HasValue && sectorId.Value > 0)
            {
                query = query.Where(p => p.Category != null && p.Category.SectorId == sectorId.Value);
            }

            if (categoryId.HasValue && categoryId.Value > 0)
            {
                query = query.Where(p => p.ProductCategoryId == categoryId.Value);
            }

            if (!string.IsNullOrWhiteSpace(brand) &&
                !brand.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                string b = brand.Trim();
                query = query.Where(p => p.Brand != null && p.Brand == b);
            }

            if (!string.IsNullOrWhiteSpace(model) &&
                !model.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                string m = model.Trim();
                query = query.Where(p => p.Model != null && p.Model == m);
            }

            if (!string.IsNullOrWhiteSpace(size) &&
                !size.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                string s = size.Trim();
                query = query.Where(p => p.Size != null && p.Size == s);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                string q = search.Trim().ToLower();
                query = query.Where(p =>
                    p.ItemCode.ToLower().Contains(q) ||
                    p.ProductName.ToLower().Contains(q) ||
                    (p.Brand != null && p.Brand.ToLower().Contains(q)) ||
                    (p.Model != null && p.Model.ToLower().Contains(q)) ||
                    (p.Size != null && p.Size.ToLower().Contains(q)) ||
                    (p.Category != null && p.Category.ProductCategoryName.ToLower().Contains(q)));
            }

            var products = await query
                .OrderBy(p => p.ProductName)
                .ToListAsync();

            var incomingMap = await GetIncomingStockMapAsync();

            var list = products.Select(p =>
            {
                int physical = p.Stock ?? 0;
                int reserved = Math.Max(0, p.ReservedStock);
                int available = p.TrackStock ? Math.Max(0, physical - reserved) : 0;
                int incoming = incomingMap.TryGetValue(p.ProductId, out int inc) ? inc : 0;
                return new InventorySummaryDto
                {
                    ProductId = p.ProductId,
                    ItemCode = p.ItemCode,
                    ProductName = p.ProductName,
                    ProductCategoryId = p.ProductCategoryId,
                    CategoryName = p.Category != null ? p.Category.ProductCategoryName : null,
                    SectorId = p.Category != null ? p.Category.SectorId : null,
                    SectorName = p.Category != null && p.Category.Sector != null && !p.Category.Sector.IsDeleted
                        ? p.Category.Sector.SectorName
                        : null,
                    Brand = p.Brand,
                    Model = p.Model,
                    Size = p.Size,
                    StandardRate = p.StandardRate,
                    PurchaseRate = p.PurchaseRate,
                    CurrentStock = physical,
                    PhysicalStock = physical,
                    ReservedStock = reserved,
                    AvailableStock = available,
                    IncomingStock = incoming,
                    MinStock = p.MinStock,
                    TrackStock = p.TrackStock,
                    StockStatus = ComputeStockStatus(p.TrackStock, available, p.MinStock),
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

            var list = await query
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
                    ReferenceType = t.ReferenceType,
                    QuotationId = t.QuotationId,
                    InvoiceId = t.InvoiceId,
                    Remarks = t.Remarks,
                    CreatedBy = t.CreatedBy,
                    CreatedByName = t.CreatedByName,
                    CreatedAt = t.CreatedAt
                })
                .ToListAsync();

            foreach (var item in list)
            {
                item.CreatedAt = DateTime.SpecifyKind(item.CreatedAt, DateTimeKind.Utc);
            }

            return list;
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

            return await query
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
                int reservedStock = Math.Max(0, product.ReservedStock);
                int availableStock = Math.Max(0, previousStock - reservedStock);
                if (!isStockIn && dto.Quantity > availableStock)
                    throw new InvalidOperationException(
                        $"Insufficient available stock. Physical: {previousStock}, Reserved: {reservedStock}, Available: {availableStock}.");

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
                    ReferenceType = "Manual Adjustment",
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
                int reservedStock = Math.Max(0, product.ReservedStock);
                int availableStock = Math.Max(0, previousStock - reservedStock);
                if (dto.Quantity > availableStock)
                    throw new InvalidOperationException(
                        $"Insufficient available stock to scrap. Physical: {previousStock}, Reserved: {reservedStock}, Available: {availableStock}.");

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
                    ReferenceType = "Scrap",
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
                    int reservedStock = Math.Max(0, product.ReservedStock);
                    int availableStock = Math.Max(0, previousStock - reservedStock);
                    int requestedAbs = Math.Abs(quantityDelta);

                    if (quantityDelta < 0 && throwIfInsufficient && requestedAbs > availableStock)
                    {
                        throw new InvalidOperationException(
                            $"Insufficient available stock for '{product.ProductName}'. Available: {availableStock}, Requested: {requestedAbs}.");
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
                        ReferenceType = "Quotation",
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

        public async Task<InventoryDashboardDto> GetDashboardAsync()
        {
            var summary = (await GetSummaryAsync()).ToList();
            var tracked = summary.Where(x => x.TrackStock).ToList();

            var sectorGroups = summary
                .GroupBy(x => new
                {
                    x.SectorId,
                    SectorName = string.IsNullOrWhiteSpace(x.SectorName) ? "Unassigned Sector" : x.SectorName!
                })
                .Select(g => new SectorStockSummaryDto
                {
                    SectorId = g.Key.SectorId,
                    SectorName = g.Key.SectorName,
                    CategoryCount = g.Select(x => x.ProductCategoryId).Distinct().Count(),
                    ProductCount = g.Count(),
                    PhysicalStock = g.Where(x => x.TrackStock).Sum(x => x.PhysicalStock),
                    ReservedStock = g.Where(x => x.TrackStock).Sum(x => x.ReservedStock),
                    AvailableStock = g.Where(x => x.TrackStock).Sum(x => x.AvailableStock),
                    IncomingStock = g.Sum(x => x.IncomingStock),
                    StockValue = g.Where(x => x.TrackStock).Sum(x => (decimal)x.PhysicalStock * (x.PurchaseRate ?? 0m)),
                    LowStockCount = g.Count(x => x.TrackStock && x.StockStatus == "Low Stock"),
                    OutOfStockCount = g.Count(x => x.TrackStock && x.StockStatus == "Out of Stock")
                })
                .OrderByDescending(s => s.PhysicalStock)
                .ThenBy(s => s.SectorName)
                .ToList();

            var categoryGroups = summary
                .GroupBy(x => new
                {
                    x.SectorId,
                    SectorName = string.IsNullOrWhiteSpace(x.SectorName) ? "Unassigned Sector" : x.SectorName!,
                    x.ProductCategoryId,
                    CategoryName = string.IsNullOrWhiteSpace(x.CategoryName) ? "Uncategorized" : x.CategoryName!
                })
                .Select(g => new CategoryStockSummaryDto
                {
                    SectorId = g.Key.SectorId,
                    SectorName = g.Key.SectorName,
                    ProductCategoryId = g.Key.ProductCategoryId,
                    CategoryName = g.Key.CategoryName,
                    ProductCount = g.Count(),
                    PhysicalStock = g.Where(x => x.TrackStock).Sum(x => x.PhysicalStock),
                    ReservedStock = g.Where(x => x.TrackStock).Sum(x => x.ReservedStock),
                    AvailableStock = g.Where(x => x.TrackStock).Sum(x => x.AvailableStock),
                    IncomingStock = g.Sum(x => x.IncomingStock),
                    StockValue = g.Where(x => x.TrackStock).Sum(x => (decimal)x.PhysicalStock * (x.PurchaseRate ?? 0m)),
                    LowStockCount = g.Count(x => x.TrackStock && x.StockStatus == "Low Stock"),
                    OutOfStockCount = g.Count(x => x.TrackStock && x.StockStatus == "Out of Stock")
                })
                .OrderByDescending(c => c.PhysicalStock)
                .ThenBy(c => c.CategoryName)
                .ToList();

            return new InventoryDashboardDto
            {
                TotalProducts = summary.Count,
                TotalPhysicalStock = tracked.Sum(x => x.PhysicalStock),
                AvailableStock = tracked.Sum(x => x.AvailableStock),
                ReservedStock = tracked.Sum(x => x.ReservedStock),
                IncomingStock = summary.Sum(x => x.IncomingStock),
                TotalStockValue = tracked.Sum(x => (decimal)x.PhysicalStock * (x.PurchaseRate ?? 0m)),
                LowStockProducts = tracked.Count(x => x.StockStatus == "Low Stock"),
                OutOfStockProducts = tracked.Count(x => x.StockStatus == "Out of Stock"),
                SectorSummary = sectorGroups,
                CategorySummary = categoryGroups
            };
        }

        private async Task<string> GenerateSequenceCodeAsync(string prefix, IQueryable<string> existingQuery)
        {
            int year = DateTime.UtcNow.Year;
            string fullPrefix = $"{prefix}-{year}-";
            var codes = await existingQuery.Where(c => c.StartsWith(fullPrefix)).ToListAsync();
            int maxSeq = codes
                .Select(c =>
                {
                    var parts = c.Split('-');
                    return parts.Length == 3 && int.TryParse(parts[2], out int n) ? n : 0;
                })
                .DefaultIfEmpty(0)
                .Max();
            return $"{fullPrefix}{maxSeq + 1:D3}";
        }

        public async Task<IEnumerable<InventoryReturnDto>> GetReturnsAsync(string? returnType = null)
        {
            var query = _context.InventoryReturns
                .AsNoTracking()
                .Include(r => r.Product)
                .Where(r => !r.IsDeleted);

            if (!string.IsNullOrWhiteSpace(returnType) && !returnType.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                string rt = returnType.Trim();
                query = query.Where(r => r.ReturnType == rt);
            }

            var list = await query
                .OrderByDescending(r => r.CreatedAt)
                .ThenByDescending(r => r.ReturnId)
                .Select(r => new InventoryReturnDto
                {
                    ReturnId = r.ReturnId,
                    ReturnNumber = r.ReturnNumber,
                    ReturnType = r.ReturnType,
                    ProductId = r.ProductId,
                    ItemCode = r.Product != null ? r.Product.ItemCode : string.Empty,
                    ProductName = r.Product != null ? r.Product.ProductName : string.Empty,
                    Quantity = r.Quantity,
                    PreviousStock = r.PreviousStock,
                    NewStock = r.NewStock,
                    PartyName = r.PartyName,
                    ReferenceNo = r.ReferenceNo,
                    Reason = r.Reason,
                    CreatedByName = r.CreatedByName,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync();

            foreach (var item in list)
            {
                item.CreatedAt = DateTime.SpecifyKind(item.CreatedAt, DateTimeKind.Utc);
            }
            return list;
        }

        public async Task<InventoryReturnDto> CreateReturnAsync(CreateInventoryReturnDto dto, int? userId, string? userName)
        {
            string normalizedType;
            bool isPurchaseReturn;
            if (dto.ReturnType.Equals("PurchaseReturn", StringComparison.OrdinalIgnoreCase))
            {
                normalizedType = "PurchaseReturn";
                isPurchaseReturn = true;
            }
            else if (dto.ReturnType.Equals("SalesReturn", StringComparison.OrdinalIgnoreCase))
            {
                normalizedType = "SalesReturn";
                isPurchaseReturn = false;
            }
            else
            {
                throw new ArgumentException("ReturnType must be PurchaseReturn or SalesReturn.");
            }

            await _stockLock.WaitAsync();
            try
            {
                await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
                await AcquireProductDbLockAsync(dto.ProductId);

                var product = await _context.Products
                    .FirstOrDefaultAsync(p => p.ProductId == dto.ProductId && !p.IsDeleted && p.IsActive);

                if (product == null)
                    throw new KeyNotFoundException("Product not found or inactive.");
                if (!product.TrackStock)
                    throw new InvalidOperationException("Stock tracking is disabled for this product.");

                int physical = product.Stock ?? 0;
                int reserved = Math.Max(0, product.ReservedStock);
                int available = Math.Max(0, physical - reserved);

                if (isPurchaseReturn && dto.Quantity > available)
                {
                    throw new InvalidOperationException(
                        $"Insufficient available stock for purchase return. Physical: {physical}, Reserved: {reserved}, Available: {available}.");
                }

                int nextStock = isPurchaseReturn
                    ? checked(physical - dto.Quantity)
                    : checked(physical + dto.Quantity);

                product.Stock = nextStock;

                string returnNumber = await GenerateSequenceCodeAsync(
                    isPurchaseReturn ? "PR" : "SR",
                    _context.InventoryReturns.AsNoTracking().Select(r => r.ReturnNumber));

                DateTime now = DateTime.UtcNow;
                string? cleanUser = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim();

                var entity = new InventoryReturn
                {
                    ReturnNumber = returnNumber,
                    ReturnType = normalizedType,
                    ProductId = product.ProductId,
                    Quantity = dto.Quantity,
                    PreviousStock = physical,
                    NewStock = nextStock,
                    PartyName = string.IsNullOrWhiteSpace(dto.PartyName) ? null : dto.PartyName.Trim(),
                    ReferenceNo = string.IsNullOrWhiteSpace(dto.ReferenceNo) ? null : dto.ReferenceNo.Trim(),
                    Reason = dto.Reason.Trim(),
                    CreatedBy = userId,
                    CreatedByName = cleanUser,
                    CreatedAt = now,
                    IsDeleted = false
                };

                _context.InventoryReturns.Add(entity);
                _context.InventoryTransactions.Add(new InventoryTransaction
                {
                    ProductId = product.ProductId,
                    TransactionType = isPurchaseReturn ? "Purchase Return" : "Sales Return",
                    Quantity = dto.Quantity,
                    PreviousStock = physical,
                    NewStock = nextStock,
                    ReferenceNo = string.IsNullOrWhiteSpace(dto.ReferenceNo) ? returnNumber : dto.ReferenceNo.Trim(),
                    ReferenceType = normalizedType,
                    Remarks = $"{(isPurchaseReturn ? "Returned to supplier" : "Returned from customer")}: {dto.Reason.Trim()}",
                    CreatedBy = userId,
                    CreatedByName = cleanUser,
                    CreatedAt = now,
                    IsDeleted = false
                });

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return new InventoryReturnDto
                {
                    ReturnId = entity.ReturnId,
                    ReturnNumber = entity.ReturnNumber,
                    ReturnType = entity.ReturnType,
                    ProductId = entity.ProductId,
                    ItemCode = product.ItemCode,
                    ProductName = product.ProductName,
                    Quantity = entity.Quantity,
                    PreviousStock = entity.PreviousStock,
                    NewStock = entity.NewStock,
                    PartyName = entity.PartyName,
                    ReferenceNo = entity.ReferenceNo,
                    Reason = entity.Reason,
                    CreatedByName = entity.CreatedByName,
                    CreatedAt = DateTime.SpecifyKind(entity.CreatedAt, DateTimeKind.Utc)
                };
            }
            finally
            {
                _stockLock.Release();
            }
        }

        public async Task<IEnumerable<InventorySampleDto>> GetSamplesAsync()
        {
            var list = await _context.InventorySamples
                .AsNoTracking()
                .Include(s => s.Product)
                .Where(s => !s.IsDeleted)
                .OrderByDescending(s => s.IssueDate)
                .ThenByDescending(s => s.SampleId)
                .Select(s => new InventorySampleDto
                {
                    SampleId = s.SampleId,
                    SampleNumber = s.SampleNumber,
                    ProductId = s.ProductId,
                    ItemCode = s.Product != null ? s.Product.ItemCode : string.Empty,
                    ProductName = s.Product != null ? s.Product.ProductName : string.Empty,
                    CustomerId = s.CustomerId,
                    CustomerName = s.CustomerName,
                    Quantity = s.Quantity,
                    ReturnedQuantity = s.ReturnedQuantity,
                    PendingQuantity = Math.Max(0, s.Quantity - s.ReturnedQuantity),
                    IssueDate = s.IssueDate,
                    ExpectedReturnDate = s.ExpectedReturnDate,
                    ReturnedDate = s.ReturnedDate,
                    Status = s.Status,
                    Remarks = s.Remarks,
                    CreatedByName = s.CreatedByName
                })
                .ToListAsync();

            foreach (var item in list)
            {
                item.IssueDate = DateTime.SpecifyKind(item.IssueDate, DateTimeKind.Utc);
                if (item.ExpectedReturnDate.HasValue)
                    item.ExpectedReturnDate = DateTime.SpecifyKind(item.ExpectedReturnDate.Value, DateTimeKind.Utc);
                if (item.ReturnedDate.HasValue)
                    item.ReturnedDate = DateTime.SpecifyKind(item.ReturnedDate.Value, DateTimeKind.Utc);
            }
            return list;
        }

        public async Task<InventorySampleDto> IssueSampleAsync(CreateInventorySampleDto dto, int? userId, string? userName)
        {
            await _stockLock.WaitAsync();
            try
            {
                await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
                await AcquireProductDbLockAsync(dto.ProductId);

                var product = await _context.Products
                    .FirstOrDefaultAsync(p => p.ProductId == dto.ProductId && !p.IsDeleted && p.IsActive);

                if (product == null)
                    throw new KeyNotFoundException("Product not found or inactive.");
                if (!product.TrackStock)
                    throw new InvalidOperationException("Stock tracking is disabled for this product.");

                int physical = product.Stock ?? 0;
                int reserved = Math.Max(0, product.ReservedStock);
                int available = Math.Max(0, physical - reserved);
                if (dto.Quantity > available)
                {
                    throw new InvalidOperationException(
                        $"Insufficient available stock for sample issue. Physical: {physical}, Reserved: {reserved}, Available: {available}.");
                }

                int nextStock = checked(physical - dto.Quantity);
                product.Stock = nextStock;

                string sampleNumber = await GenerateSequenceCodeAsync(
                    "SMP",
                    _context.InventorySamples.AsNoTracking().Select(s => s.SampleNumber));

                DateTime now = DateTime.UtcNow;
                string? cleanUser = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim();

                var entity = new InventorySample
                {
                    SampleNumber = sampleNumber,
                    ProductId = product.ProductId,
                    CustomerId = dto.CustomerId,
                    CustomerName = dto.CustomerName.Trim(),
                    Quantity = dto.Quantity,
                    ReturnedQuantity = 0,
                    IssueDate = now,
                    ExpectedReturnDate = dto.ExpectedReturnDate,
                    Status = "Issued",
                    Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim(),
                    CreatedBy = userId,
                    CreatedByName = cleanUser,
                    CreatedAt = now,
                    IsDeleted = false
                };

                _context.InventorySamples.Add(entity);
                _context.InventoryTransactions.Add(new InventoryTransaction
                {
                    ProductId = product.ProductId,
                    TransactionType = "Sample Issued",
                    Quantity = dto.Quantity,
                    PreviousStock = physical,
                    NewStock = nextStock,
                    ReferenceNo = sampleNumber,
                    ReferenceType = "Sample",
                    Remarks = $"Sample issued to {entity.CustomerName}",
                    CreatedBy = userId,
                    CreatedByName = cleanUser,
                    CreatedAt = now,
                    IsDeleted = false
                });

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return new InventorySampleDto
                {
                    SampleId = entity.SampleId,
                    SampleNumber = entity.SampleNumber,
                    ProductId = entity.ProductId,
                    ItemCode = product.ItemCode,
                    ProductName = product.ProductName,
                    CustomerId = entity.CustomerId,
                    CustomerName = entity.CustomerName,
                    Quantity = entity.Quantity,
                    ReturnedQuantity = entity.ReturnedQuantity,
                    PendingQuantity = entity.Quantity,
                    IssueDate = DateTime.SpecifyKind(entity.IssueDate, DateTimeKind.Utc),
                    ExpectedReturnDate = entity.ExpectedReturnDate,
                    Status = entity.Status,
                    Remarks = entity.Remarks,
                    CreatedByName = entity.CreatedByName
                };
            }
            finally
            {
                _stockLock.Release();
            }
        }

        public async Task<InventorySampleDto> ReturnSampleAsync(int sampleId, ReturnInventorySampleDto dto, int? userId, string? userName)
        {
            await _stockLock.WaitAsync();
            try
            {
                await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

                var sample = await _context.InventorySamples
                    .Include(s => s.Product)
                    .FirstOrDefaultAsync(s => s.SampleId == sampleId && !s.IsDeleted);

                if (sample == null)
                    throw new KeyNotFoundException("Sample record not found.");
                if (sample.Status == "Returned" || sample.Status == "Closed")
                    throw new InvalidOperationException($"Sample is already '{sample.Status}'.");

                int pending = Math.Max(0, sample.Quantity - sample.ReturnedQuantity);
                if (dto.ReturnQuantity <= 0 || dto.ReturnQuantity > pending)
                    throw new InvalidOperationException($"Return quantity must be between 1 and pending ({pending}).");

                await AcquireProductDbLockAsync(sample.ProductId);

                var product = await _context.Products.FirstOrDefaultAsync(p => p.ProductId == sample.ProductId && !p.IsDeleted);
                if (product != null && product.TrackStock)
                {
                    int prev = product.Stock ?? 0;
                    int next = checked(prev + dto.ReturnQuantity);
                    product.Stock = next;

                    _context.InventoryTransactions.Add(new InventoryTransaction
                    {
                        ProductId = product.ProductId,
                        TransactionType = "Sample Returned",
                        Quantity = dto.ReturnQuantity,
                        PreviousStock = prev,
                        NewStock = next,
                        ReferenceNo = sample.SampleNumber,
                        ReferenceType = "Sample",
                        Remarks = string.IsNullOrWhiteSpace(dto.Remarks)
                            ? $"Sample returned by {sample.CustomerName}"
                            : dto.Remarks.Trim(),
                        CreatedBy = userId,
                        CreatedByName = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim(),
                        CreatedAt = DateTime.UtcNow,
                        IsDeleted = false
                    });
                }

                sample.ReturnedQuantity += dto.ReturnQuantity;
                sample.ReturnedDate = DateTime.UtcNow;
                sample.Status = sample.ReturnedQuantity >= sample.Quantity ? "Returned" : "Partially Returned";

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return new InventorySampleDto
                {
                    SampleId = sample.SampleId,
                    SampleNumber = sample.SampleNumber,
                    ProductId = sample.ProductId,
                    ItemCode = sample.Product?.ItemCode ?? string.Empty,
                    ProductName = sample.Product?.ProductName ?? string.Empty,
                    CustomerId = sample.CustomerId,
                    CustomerName = sample.CustomerName,
                    Quantity = sample.Quantity,
                    ReturnedQuantity = sample.ReturnedQuantity,
                    PendingQuantity = Math.Max(0, sample.Quantity - sample.ReturnedQuantity),
                    IssueDate = DateTime.SpecifyKind(sample.IssueDate, DateTimeKind.Utc),
                    ExpectedReturnDate = sample.ExpectedReturnDate,
                    ReturnedDate = sample.ReturnedDate,
                    Status = sample.Status,
                    Remarks = sample.Remarks,
                    CreatedByName = sample.CreatedByName
                };
            }
            finally
            {
                _stockLock.Release();
            }
        }

        public async Task<bool> CloseSampleAsync(int sampleId, int? userId, string? userName)
        {
            var sample = await _context.InventorySamples
                .FirstOrDefaultAsync(s => s.SampleId == sampleId && !s.IsDeleted);
            if (sample == null) return false;
            if (sample.Status == "Closed" || sample.Status == "Returned")
                return true;

            sample.Status = "Closed";

            var product = await _context.Products
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.ProductId == sample.ProductId && !p.IsDeleted);

            int currentStock = product?.Stock ?? 0;
            int unreturnedQty = Math.Max(0, sample.Quantity - sample.ReturnedQuantity);

            _context.InventoryTransactions.Add(new InventoryTransaction
            {
                ProductId = sample.ProductId,
                TransactionType = "Sample Closed",
                Quantity = unreturnedQty,
                PreviousStock = currentStock,
                NewStock = currentStock,
                ReferenceNo = sample.SampleNumber,
                ReferenceType = "Sample",
                Remarks = unreturnedQty > 0
                    ? $"Sample closed for {sample.CustomerName} ({unreturnedQty} qty closed without return)"
                    : $"Sample closed for {sample.CustomerName}",
                CreatedBy = userId,
                CreatedByName = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim(),
                CreatedAt = DateTime.UtcNow,
                IsDeleted = false
            });

            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<IEnumerable<StockAuditDto>> GetAuditsAsync()
        {
            var audits = await _context.StockAudits
                .AsNoTracking()
                .Include(a => a.Items)
                .ThenInclude(i => i.Product)
                .Where(a => !a.IsDeleted)
                .OrderByDescending(a => a.AuditDate)
                .ThenByDescending(a => a.StockAuditId)
                .ToListAsync();

            return audits.Select(a => new StockAuditDto
            {
                StockAuditId = a.StockAuditId,
                AuditNumber = a.AuditNumber,
                AuditDate = DateTime.SpecifyKind(a.AuditDate, DateTimeKind.Utc),
                Status = a.Status,
                AdjustStock = a.AdjustStock,
                Notes = a.Notes,
                AuditedByName = a.AuditedByName,
                TotalItems = a.Items.Count,
                DiscrepancyCount = a.Items.Count(i => i.Variance != 0),
                Items = a.Items.Select(i => new StockAuditItemDto
                {
                    StockAuditItemId = i.StockAuditItemId,
                    ProductId = i.ProductId,
                    ItemCode = i.Product?.ItemCode ?? string.Empty,
                    ProductName = i.Product?.ProductName ?? string.Empty,
                    SystemStock = i.SystemStock,
                    PhysicalCount = i.PhysicalCount,
                    Variance = i.Variance,
                    Remarks = i.Remarks
                }).ToList()
            }).ToList();
        }

        public async Task<StockAuditDto?> GetAuditByIdAsync(int auditId)
        {
            var audits = await GetAuditsAsync();
            return audits.FirstOrDefault(a => a.StockAuditId == auditId);
        }

        public async Task<StockAuditDto> CreateAuditAsync(CreateStockAuditDto dto, int? userId, string? userName)
        {
            if (dto.Items == null || dto.Items.Count == 0)
                throw new ArgumentException("At least one product count is required for stock audit.");

            await _stockLock.WaitAsync();
            try
            {
                await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

                var productIds = dto.Items.Select(i => i.ProductId).Distinct().OrderBy(id => id).ToList();
                foreach (int pid in productIds)
                {
                    await AcquireProductDbLockAsync(pid);
                }

                var products = await _context.Products
                    .Where(p => productIds.Contains(p.ProductId) && !p.IsDeleted)
                    .ToDictionaryAsync(p => p.ProductId);

                if (products.Count != productIds.Count)
                    throw new KeyNotFoundException("One or more products were not found.");

                string auditNumber = await GenerateSequenceCodeAsync(
                    "AUD",
                    _context.StockAudits.AsNoTracking().Select(a => a.AuditNumber));

                DateTime now = DateTime.UtcNow;
                string? cleanUser = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim();

                var audit = new StockAudit
                {
                    AuditNumber = auditNumber,
                    AuditDate = now,
                    Status = "Completed",
                    AdjustStock = dto.AdjustStock,
                    Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
                    AuditedBy = userId,
                    AuditedByName = cleanUser,
                    CreatedAt = now,
                    IsDeleted = false
                };

                foreach (var itemDto in dto.Items)
                {
                    var product = products[itemDto.ProductId];
                    int systemStock = product.Stock ?? 0;
                    int variance = itemDto.PhysicalCount - systemStock;

                    if (dto.AdjustStock && variance != 0 && product.TrackStock)
                    {
                        if (itemDto.PhysicalCount < Math.Max(0, product.ReservedStock))
                        {
                            throw new InvalidOperationException(
                                $"Physical count ({itemDto.PhysicalCount}) for '{product.ProductName}' cannot be less than reserved stock ({product.ReservedStock}).");
                        }

                        product.Stock = itemDto.PhysicalCount;
                        _context.InventoryTransactions.Add(new InventoryTransaction
                        {
                            ProductId = product.ProductId,
                            TransactionType = variance > 0 ? "Audit Adjustment (+)" : "Audit Adjustment (-)",
                            Quantity = Math.Abs(variance),
                            PreviousStock = systemStock,
                            NewStock = itemDto.PhysicalCount,
                            ReferenceNo = auditNumber,
                            ReferenceType = "StockAudit",
                            Remarks = string.IsNullOrWhiteSpace(itemDto.Remarks)
                                ? $"Stock audit reconciliation ({auditNumber})"
                                : itemDto.Remarks.Trim(),
                            CreatedBy = userId,
                            CreatedByName = cleanUser,
                            CreatedAt = now,
                            IsDeleted = false
                        });
                    }

                    audit.Items.Add(new StockAuditItem
                    {
                        ProductId = product.ProductId,
                        SystemStock = systemStock,
                        PhysicalCount = itemDto.PhysicalCount,
                        Variance = variance,
                        Remarks = string.IsNullOrWhiteSpace(itemDto.Remarks) ? null : itemDto.Remarks.Trim()
                    });
                }

                _context.StockAudits.Add(audit);
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return (await GetAuditByIdAsync(audit.StockAuditId))!;
            }
            finally
            {
                _stockLock.Release();
            }
        }

        public async Task<IEnumerable<StockValuationItemDto>> GetValuationAsync()
        {
            var summary = await GetSummaryAsync();
            return summary
                .Where(x => x.TrackStock)
                .Select(x => new StockValuationItemDto
                {
                    ProductId = x.ProductId,
                    ItemCode = x.ItemCode,
                    ProductName = x.ProductName,
                    CategoryName = x.CategoryName,
                    Brand = x.Brand,
                    PhysicalStock = x.PhysicalStock,
                    ReservedStock = x.ReservedStock,
                    AvailableStock = x.AvailableStock,
                    PurchaseRate = x.PurchaseRate,
                    StandardRate = x.StandardRate,
                    PurchaseValue = Math.Round((decimal)x.PhysicalStock * (x.PurchaseRate ?? 0m), 2, MidpointRounding.AwayFromZero),
                    SaleValue = Math.Round((decimal)x.PhysicalStock * x.StandardRate, 2, MidpointRounding.AwayFromZero)
                })
                .OrderByDescending(v => v.PurchaseValue)
                .ThenBy(v => v.ProductName)
                .ToList();
        }

        public async Task<IEnumerable<StockAgeingItemDto>> GetAgeingAsync()
        {
            var summary = (await GetSummaryAsync()).Where(x => x.TrackStock && x.PhysicalStock > 0).ToList();
            var productIds = summary.Select(s => s.ProductId).ToList();

            var lastMovements = productIds.Count > 0
                ? await _context.InventoryTransactions
                    .AsNoTracking()
                    .Where(t => !t.IsDeleted && productIds.Contains(t.ProductId))
                    .GroupBy(t => t.ProductId)
                    .Select(g => new { ProductId = g.Key, LastDate = g.Max(t => t.CreatedAt) })
                    .ToDictionaryAsync(x => x.ProductId, x => x.LastDate)
                : new Dictionary<int, DateTime>();

            DateTime now = DateTime.UtcNow;

            return summary.Select(item =>
            {
                DateTime? lastDate = lastMovements.TryGetValue(item.ProductId, out var dt)
                    ? DateTime.SpecifyKind(dt, DateTimeKind.Utc)
                    : null;

                int ageDays = lastDate.HasValue ? Math.Max(0, (int)(now - lastDate.Value).TotalDays) : 999;
                string bucket = !lastDate.HasValue
                    ? "No Movement History"
                    : ageDays <= 30
                        ? "0-30 Days"
                        : ageDays <= 60
                            ? "31-60 Days"
                            : ageDays <= 90
                                ? "61-90 Days"
                                : "90+ Days (Slow Moving)";

                return new StockAgeingItemDto
                {
                    ProductId = item.ProductId,
                    ItemCode = item.ItemCode,
                    ProductName = item.ProductName,
                    CategoryName = item.CategoryName,
                    Brand = item.Brand,
                    PhysicalStock = item.PhysicalStock,
                    StockValue = Math.Round((decimal)item.PhysicalStock * (item.PurchaseRate ?? 0m), 2, MidpointRounding.AwayFromZero),
                    LastMovementDate = lastDate,
                    AgeDays = ageDays,
                    AgeingBucket = bucket
                };
            })
            .OrderByDescending(a => a.AgeDays)
            .ThenBy(a => a.ProductName)
            .ToList();
        }

        public async Task<BulkStockImportResultDto> BulkImportAdjustmentsAsync(
            List<BulkStockImportRowDto> rows,
            int? userId,
            string? userName)
        {
            var result = new BulkStockImportResultDto { TotalRows = rows?.Count ?? 0 };
            if (rows == null || rows.Count == 0)
                return result;

            var activeProducts = await _context.Products
                .Where(p => !p.IsDeleted && p.IsActive && !string.IsNullOrWhiteSpace(p.ItemCode))
                .OrderBy(p => p.ProductId)
                .ToListAsync();

            var productsByCode = new Dictionary<string, CompanyPlatform.Core.Models.CRM.Product>();
            foreach (var p in activeProducts)
            {
                var key = p.ItemCode.Trim().ToUpper();
                if (!productsByCode.ContainsKey(key))
                {
                    productsByCode[key] = p;
                }
            }

            await _stockLock.WaitAsync();
            try
            {
                var strategy = _context.Database.CreateExecutionStrategy();
                await strategy.ExecuteAsync(async () =>
                {
                    await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
                DateTime now = DateTime.UtcNow;
                string? cleanUser = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim();

                for (int i = 0; i < rows.Count; i++)
                {
                    var row = rows[i];
                    string code = (row.ItemCode ?? string.Empty).Trim().ToUpper();
                    if (string.IsNullOrWhiteSpace(code) || !productsByCode.TryGetValue(code, out var product))
                    {
                        result.Failed++;
                        result.Errors.Add($"Row {i + 1}: Item Code '{row.ItemCode}' not found or inactive.");
                        continue;
                    }
                    if (!product.TrackStock)
                    {
                        result.Failed++;
                        result.Errors.Add($"Row {i + 1}: Stock tracking disabled for '{product.ItemCode}'.");
                        continue;
                    }
                    if (row.Quantity <= 0)
                    {
                        result.Failed++;
                        result.Errors.Add($"Row {i + 1}: Quantity must be greater than 0 for '{product.ItemCode}'.");
                        continue;
                    }

                    await AcquireProductDbLockAsync(product.ProductId);

                    int prev = product.Stock ?? 0;
                    int reserved = Math.Max(0, product.ReservedStock);
                    int available = Math.Max(0, prev - reserved);
                    string action = (row.ActionType ?? "StockIn").Trim();
                    int next;
                    string txType;

                    if (action.Equals("StockOut", StringComparison.OrdinalIgnoreCase))
                    {
                        if (row.Quantity > available)
                        {
                            result.Failed++;
                            result.Errors.Add($"Row {i + 1}: Insufficient available stock ({available}) for '{product.ItemCode}'.");
                            continue;
                        }
                        next = checked(prev - row.Quantity);
                        txType = "Bulk Stock Out";
                    }
                    else if (action.Equals("Opening", StringComparison.OrdinalIgnoreCase))
                    {
                        if (row.Quantity < reserved)
                        {
                            result.Failed++;
                            result.Errors.Add($"Row {i + 1}: Opening stock ({row.Quantity}) cannot be less than reserved ({reserved}) for '{product.ItemCode}'.");
                            continue;
                        }
                        next = row.Quantity;
                        txType = "Opening Stock";
                    }
                    else
                    {
                        next = checked(prev + row.Quantity);
                        txType = "Bulk Stock In";
                    }

                    product.Stock = next;
                    _context.InventoryTransactions.Add(new InventoryTransaction
                    {
                        ProductId = product.ProductId,
                        TransactionType = txType,
                        Quantity = action.Equals("Opening", StringComparison.OrdinalIgnoreCase) ? Math.Abs(next - prev) : row.Quantity,
                        PreviousStock = prev,
                        NewStock = next,
                        ReferenceNo = string.IsNullOrWhiteSpace(row.ReferenceNo) ? "Bulk Excel" : row.ReferenceNo.Trim(),
                        ReferenceType = "BulkImport",
                        Remarks = string.IsNullOrWhiteSpace(row.Remarks) ? "Bulk stock import" : row.Remarks.Trim(),
                        CreatedBy = userId,
                        CreatedByName = cleanUser,
                        CreatedAt = now,
                        IsDeleted = false
                    });
                    result.Succeeded++;
                }

                    await _context.SaveChangesAsync();
                    await transaction.CommitAsync();
                });
                return result;
            }
            finally
            {
                _stockLock.Release();
            }
        }
    }
}

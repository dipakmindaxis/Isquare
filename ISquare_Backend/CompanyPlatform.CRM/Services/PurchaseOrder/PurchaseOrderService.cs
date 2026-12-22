using System.Data;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.CRM.DTO.PurchaseOrder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using PurchaseOrderModel = CompanyPlatform.Core.Models.CRM.PurchaseOrder;
using PurchaseOrderItemModel = CompanyPlatform.Core.Models.CRM.PurchaseOrderItem;

namespace CompanyPlatform.CRM.Services.PurchaseOrder
{
    public class PurchaseOrderService : IPurchaseOrderService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<PurchaseOrderService> _logger;

        public PurchaseOrderService(ApplicationDBContext context, ILogger<PurchaseOrderService> logger)
        {
            _context = context;
            _logger = logger;
        }

        private async Task<string> GeneratePoNumberAsync()
        {
            int year = DateTime.UtcNow.Year;
            string prefix = $"PO-{year}-";
            var existing = await _context.PurchaseOrders
                .AsNoTracking()
                .Where(p => p.PurchaseOrderNumber.StartsWith(prefix))
                .Select(p => p.PurchaseOrderNumber)
                .ToListAsync();

            int maxSeq = existing
                .Select(code =>
                {
                    var parts = code.Split('-');
                    return parts.Length == 3 && int.TryParse(parts[2], out int n) ? n : 0;
                })
                .DefaultIfEmpty(0)
                .Max();

            return $"{prefix}{maxSeq + 1:D3}";
        }

        private static PurchaseOrderDto MapToDto(PurchaseOrderModel po)
        {
            return new PurchaseOrderDto
            {
                PurchaseOrderId = po.PurchaseOrderId,
                PurchaseOrderNumber = po.PurchaseOrderNumber,
                SupplierName = po.SupplierName,
                SupplierContact = po.SupplierContact,
                SupplierEmail = po.SupplierEmail,
                OrderDate = DateTime.SpecifyKind(po.OrderDate, DateTimeKind.Utc),
                ExpectedDeliveryDate = po.ExpectedDeliveryDate.HasValue
                    ? DateTime.SpecifyKind(po.ExpectedDeliveryDate.Value, DateTimeKind.Utc)
                    : null,
                Status = po.Status,
                Subtotal = po.Subtotal,
                TaxAmount = po.TaxAmount,
                GrandTotal = po.GrandTotal,
                Remarks = po.Remarks,
                CreatedByName = po.CreatedByName,
                CreatedAt = DateTime.SpecifyKind(po.CreatedAt, DateTimeKind.Utc),
                Items = po.Items.Select(i => new PurchaseOrderItemDto
                {
                    PurchaseOrderItemId = i.PurchaseOrderItemId,
                    PurchaseOrderId = i.PurchaseOrderId,
                    ProductId = i.ProductId,
                    ItemCode = i.ItemCode,
                    ItemName = i.ItemName,
                    OrderedQty = i.OrderedQty,
                    ReceivedQty = i.ReceivedQty,
                    UnitRate = i.UnitRate,
                    GstRate = i.GstRate,
                    LineTotal = i.LineTotal
                }).ToList()
            };
        }

        public async Task<IEnumerable<PurchaseOrderDto>> GetAllAsync()
        {
            var list = await _context.PurchaseOrders
                .AsNoTracking()
                .Include(p => p.Items)
                .Where(p => !p.IsDeleted)
                .OrderByDescending(p => p.CreatedAt)
                .ThenByDescending(p => p.PurchaseOrderId)
                .ToListAsync();

            return list.Select(MapToDto).ToList();
        }

        public async Task<PurchaseOrderDto?> GetByIdAsync(int id)
        {
            var po = await _context.PurchaseOrders
                .AsNoTracking()
                .Include(p => p.Items)
                .FirstOrDefaultAsync(p => p.PurchaseOrderId == id && !p.IsDeleted);

            return po == null ? null : MapToDto(po);
        }

        public async Task<PurchaseOrderDto> CreateAsync(CreatePurchaseOrderDto dto, int? userId, string? userName)
        {
            if (string.IsNullOrWhiteSpace(dto.SupplierName))
                throw new ArgumentException("Supplier name is required.");

            if (dto.Items == null || dto.Items.Count == 0)
                throw new ArgumentException("At least one product item is required.");

            var productIds = dto.Items.Select(i => i.ProductId).Distinct().ToList();
            var products = await _context.Products
                .AsNoTracking()
                .Where(p => productIds.Contains(p.ProductId) && !p.IsDeleted && p.IsActive)
                .ToDictionaryAsync(p => p.ProductId);

            if (products.Count != productIds.Count)
                throw new KeyNotFoundException("One or more selected products were not found or are inactive.");

            decimal subtotal = 0m;
            decimal taxAmount = 0m;
            var poItems = new List<PurchaseOrderItemModel>();

            foreach (var itemDto in dto.Items)
            {
                if (itemDto.OrderedQty <= 0)
                    throw new ArgumentException("Ordered quantity must be at least 1.");

                var prod = products[itemDto.ProductId];
                decimal baseAmount = Math.Round(itemDto.OrderedQty * itemDto.UnitRate, 2, MidpointRounding.AwayFromZero);
                decimal gst = Math.Round(baseAmount * itemDto.GstRate / 100m, 2, MidpointRounding.AwayFromZero);
                decimal lineTotal = baseAmount + gst;

                subtotal += baseAmount;
                taxAmount += gst;

                poItems.Add(new PurchaseOrderItemModel
                {
                    ProductId = prod.ProductId,
                    ItemCode = prod.ItemCode,
                    ItemName = prod.ProductName,
                    OrderedQty = itemDto.OrderedQty,
                    ReceivedQty = 0,
                    UnitRate = itemDto.UnitRate,
                    GstRate = itemDto.GstRate,
                    LineTotal = lineTotal
                });
            }

            string poNumber = await GeneratePoNumberAsync();
            DateTime now = DateTime.UtcNow;

            var po = new PurchaseOrderModel
            {
                PurchaseOrderNumber = poNumber,
                SupplierName = dto.SupplierName.Trim(),
                SupplierContact = string.IsNullOrWhiteSpace(dto.SupplierContact) ? null : dto.SupplierContact.Trim(),
                SupplierEmail = string.IsNullOrWhiteSpace(dto.SupplierEmail) ? null : dto.SupplierEmail.Trim(),
                OrderDate = now,
                ExpectedDeliveryDate = dto.ExpectedDeliveryDate,
                Status = "Ordered",
                Subtotal = subtotal,
                TaxAmount = taxAmount,
                GrandTotal = subtotal + taxAmount,
                Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim(),
                CreatedBy = userId,
                CreatedByName = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim(),
                CreatedAt = now,
                IsDeleted = false,
                Items = poItems
            };

            _context.PurchaseOrders.Add(po);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Created Purchase Order {PoNumber} with {ItemCount} items.", po.PurchaseOrderNumber, po.Items.Count);
            return MapToDto(po);
        }

        public async Task<PurchaseOrderDto> ReceiveAsync(int id, ReceivePurchaseOrderDto dto, int? userId, string? userName)
        {
            if (dto.Items == null || dto.Items.Count == 0)
                throw new ArgumentException("At least one item to receive is required.");

            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            var po = await _context.PurchaseOrders
                .Include(p => p.Items)
                .FirstOrDefaultAsync(p => p.PurchaseOrderId == id && !p.IsDeleted);

            if (po == null)
                throw new KeyNotFoundException("Purchase order not found.");

            if (po.Status.Equals("Cancelled", StringComparison.OrdinalIgnoreCase) ||
                po.Status.Equals("Received", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException($"Cannot receive material for a purchase order in '{po.Status}' status.");
            }

            var itemMap = po.Items.ToDictionary(i => i.PurchaseOrderItemId);
            var distinctProductIds = new List<int>();
            foreach (var r in dto.Items)
            {
                if (!itemMap.TryGetValue(r.PurchaseOrderItemId, out var poItem))
                    throw new KeyNotFoundException($"Purchase order item #{r.PurchaseOrderItemId} not found.");
                int pending = Math.Max(0, poItem.OrderedQty - poItem.ReceivedQty);
                if (r.ReceiveQty <= 0 || r.ReceiveQty > pending)
                    throw new InvalidOperationException($"Invalid receive quantity for '{poItem.ItemName}'. Pending quantity is {pending}.");
                if (!distinctProductIds.Contains(poItem.ProductId))
                    distinctProductIds.Add(poItem.ProductId);
            }

            distinctProductIds.Sort();
            foreach (int pid in distinctProductIds)
            {
                if (_context.Database.IsRelational())
                {
                    string lockResource = $"Inventory_Product_{pid}";
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"EXEC sp_getapplock @Resource = {lockResource}, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000");
                }
            }

            var products = await _context.Products
                .Where(p => distinctProductIds.Contains(p.ProductId) && !p.IsDeleted)
                .ToDictionaryAsync(p => p.ProductId);

            DateTime now = DateTime.UtcNow;
            string? cleanUser = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim();

            foreach (var r in dto.Items)
            {
                var poItem = itemMap[r.PurchaseOrderItemId];
                poItem.ReceivedQty += r.ReceiveQty;

                if (products.TryGetValue(poItem.ProductId, out var product) && product.TrackStock)
                {
                    int prev = product.Stock ?? 0;
                    int next = checked(prev + r.ReceiveQty);
                    product.Stock = next;

                    _context.InventoryTransactions.Add(new InventoryTransaction
                    {
                        ProductId = product.ProductId,
                        TransactionType = "Purchase Inward",
                        Quantity = r.ReceiveQty,
                        PreviousStock = prev,
                        NewStock = next,
                        ReferenceNo = po.PurchaseOrderNumber,
                        ReferenceType = "PurchaseOrder",
                        PurchaseOrderId = po.PurchaseOrderId,
                        Remarks = string.IsNullOrWhiteSpace(dto.Remarks)
                            ? $"Material received against PO {po.PurchaseOrderNumber}"
                            : dto.Remarks.Trim(),
                        CreatedBy = userId,
                        CreatedByName = cleanUser,
                        CreatedAt = now,
                        IsDeleted = false
                    });
                }
            }

            bool allReceived = po.Items.All(i => i.ReceivedQty >= i.OrderedQty);
            po.Status = allReceived ? "Received" : "Partially Received";
            po.UpdatedAt = now;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return MapToDto(po);
        }

        public async Task<bool> CancelAsync(int id)
        {
            var po = await _context.PurchaseOrders
                .Include(p => p.Items)
                .FirstOrDefaultAsync(p => p.PurchaseOrderId == id && !p.IsDeleted);

            if (po == null)
                return false;

            if (po.Status.Equals("Received", StringComparison.OrdinalIgnoreCase) ||
                po.Items.Any(i => i.ReceivedQty > 0))
            {
                throw new InvalidOperationException("Cannot cancel a purchase order that has already received stock.");
            }

            po.Status = "Cancelled";
            po.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return true;
        }
    }
}

using System.Data;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.CRM.DTO.DeliveryChallan;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using DeliveryChallanModel = CompanyPlatform.Core.Models.CRM.DeliveryChallan;
using DeliveryChallanItemModel = CompanyPlatform.Core.Models.CRM.DeliveryChallanItem;

namespace CompanyPlatform.CRM.Services.DeliveryChallan
{
    public class DeliveryChallanService : IDeliveryChallanService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<DeliveryChallanService> _logger;

        public DeliveryChallanService(ApplicationDBContext context, ILogger<DeliveryChallanService> logger)
        {
            _context = context;
            _logger = logger;
        }

        private async Task<string> GenerateChallanNumberAsync()
        {
            int year = DateTime.UtcNow.Year;
            string prefix = $"DC-{year}-";
            var existing = await _context.DeliveryChallans
                .AsNoTracking()
                .Where(c => c.ChallanNumber.StartsWith(prefix))
                .Select(c => c.ChallanNumber)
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

        private async Task<DeliveryChallanDto> MapToDtoAsync(DeliveryChallanModel dc)
        {
            string? customerName = await _context.Companies
                .AsNoTracking()
                .Where(c => c.CompanyId == dc.CustomerId)
                .Select(c => !string.IsNullOrWhiteSpace(c.CustomerName) ? c.CustomerName : c.CompanyName)
                .FirstOrDefaultAsync();

            string? soNumber = dc.SalesOrderId.HasValue
                ? await _context.SalesOrders
                    .AsNoTracking()
                    .Where(s => s.SalesOrderId == dc.SalesOrderId.Value)
                    .Select(s => s.SalesOrderNumber)
                    .FirstOrDefaultAsync()
                : null;

            return new DeliveryChallanDto
            {
                DeliveryChallanId = dc.DeliveryChallanId,
                ChallanNumber = dc.ChallanNumber,
                SalesOrderId = dc.SalesOrderId,
                SalesOrderNumber = soNumber,
                CustomerId = dc.CustomerId,
                CustomerName = customerName,
                ChallanDate = DateTime.SpecifyKind(dc.ChallanDate, DateTimeKind.Utc),
                Status = dc.Status,
                VehicleNumber = dc.VehicleNumber,
                TransporterName = dc.TransporterName,
                DeliveryAddress = dc.DeliveryAddress,
                Remarks = dc.Remarks,
                CreatedByName = dc.CreatedByName,
                CreatedAt = DateTime.SpecifyKind(dc.CreatedAt, DateTimeKind.Utc),
                Items = dc.Items.Select(i => new DeliveryChallanItemDto
                {
                    DeliveryChallanItemId = i.DeliveryChallanItemId,
                    DeliveryChallanId = i.DeliveryChallanId,
                    SalesOrderItemId = i.SalesOrderItemId,
                    ProductId = i.ProductId,
                    ItemCode = i.ItemCode,
                    ItemName = i.ItemName,
                    Quantity = i.Quantity,
                    UnitRate = i.UnitRate
                }).ToList()
            };
        }

        public async Task<IEnumerable<DeliveryChallanDto>> GetAllAsync()
        {
            var list = await _context.DeliveryChallans
                .AsNoTracking()
                .Include(d => d.Items)
                .Where(d => !d.IsDeleted)
                .OrderByDescending(d => d.CreatedAt)
                .ThenByDescending(d => d.DeliveryChallanId)
                .ToListAsync();

            var customerMap = await _context.Companies
                .AsNoTracking()
                .ToDictionaryAsync(
                    c => c.CompanyId,
                    c => !string.IsNullOrWhiteSpace(c.CustomerName) ? c.CustomerName : c.CompanyName);

            var soIds = list.Where(x => x.SalesOrderId.HasValue).Select(x => x.SalesOrderId!.Value).Distinct().ToList();
            var soMap = soIds.Count > 0
                ? await _context.SalesOrders
                    .AsNoTracking()
                    .Where(s => soIds.Contains(s.SalesOrderId))
                    .ToDictionaryAsync(s => s.SalesOrderId, s => s.SalesOrderNumber)
                : new Dictionary<int, string>();

            return list.Select(dc => new DeliveryChallanDto
            {
                DeliveryChallanId = dc.DeliveryChallanId,
                ChallanNumber = dc.ChallanNumber,
                SalesOrderId = dc.SalesOrderId,
                SalesOrderNumber = dc.SalesOrderId.HasValue && soMap.TryGetValue(dc.SalesOrderId.Value, out var soNum) ? soNum : null,
                CustomerId = dc.CustomerId,
                CustomerName = customerMap.TryGetValue(dc.CustomerId, out var cName) ? cName : null,
                ChallanDate = DateTime.SpecifyKind(dc.ChallanDate, DateTimeKind.Utc),
                Status = dc.Status,
                VehicleNumber = dc.VehicleNumber,
                TransporterName = dc.TransporterName,
                DeliveryAddress = dc.DeliveryAddress,
                Remarks = dc.Remarks,
                CreatedByName = dc.CreatedByName,
                CreatedAt = DateTime.SpecifyKind(dc.CreatedAt, DateTimeKind.Utc),
                Items = dc.Items.Select(i => new DeliveryChallanItemDto
                {
                    DeliveryChallanItemId = i.DeliveryChallanItemId,
                    DeliveryChallanId = i.DeliveryChallanId,
                    SalesOrderItemId = i.SalesOrderItemId,
                    ProductId = i.ProductId,
                    ItemCode = i.ItemCode,
                    ItemName = i.ItemName,
                    Quantity = i.Quantity,
                    UnitRate = i.UnitRate
                }).ToList()
            }).ToList();
        }

        public async Task<DeliveryChallanDto?> GetByIdAsync(int id)
        {
            var dc = await _context.DeliveryChallans
                .AsNoTracking()
                .Include(d => d.Items)
                .FirstOrDefaultAsync(d => d.DeliveryChallanId == id && !d.IsDeleted);

            return dc == null ? null : await MapToDtoAsync(dc);
        }

        public async Task<DeliveryChallanDto> CreateAndDispatchAsync(CreateDeliveryChallanDto dto, int? userId, string? userName)
        {
            if (dto.CustomerId <= 0)
                throw new ArgumentException("Valid CustomerId is required.");

            if (dto.Items == null || dto.Items.Count == 0)
                throw new ArgumentException("At least one item is required for dispatch.");

            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            CompanyPlatform.Core.Models.CRM.SalesOrder? salesOrder = null;
            Dictionary<int, SalesOrderItem> soItemMap = new();

            if (dto.SalesOrderId.HasValue && dto.SalesOrderId.Value > 0)
            {
                salesOrder = await _context.SalesOrders
                    .FirstOrDefaultAsync(s => s.SalesOrderId == dto.SalesOrderId.Value && !s.IsDeleted);

                if (salesOrder == null)
                    throw new KeyNotFoundException("Linked sales order not found.");

                if (salesOrder.OrderStatus.Equals("Cancelled", StringComparison.OrdinalIgnoreCase) ||
                    salesOrder.OrderStatus.Equals("Completed", StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidOperationException($"Cannot dispatch against a sales order in '{salesOrder.OrderStatus}' status.");
                }

                if (!salesOrder.IsStockReserved && !salesOrder.OrderStatus.Equals("Confirmed", StringComparison.OrdinalIgnoreCase) && !salesOrder.OrderStatus.Equals("Partially Dispatched", StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidOperationException("Please confirm the Sales Order to reserve stock before dispatching a Delivery Challan.");
                }

                var soItems = await _context.SalesOrderItems
                    .Where(i => i.SalesOrderId == salesOrder.SalesOrderId && !i.IsDeleted)
                    .ToListAsync();
                soItemMap = soItems.ToDictionary(i => i.SalesOrderItemId);
            }

            var distinctProductIds = dto.Items.Select(i => i.ProductId).Distinct().OrderBy(id => id).ToList();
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

            if (products.Count != distinctProductIds.Count)
                throw new KeyNotFoundException("One or more products were not found.");

            string challanNumber = await GenerateChallanNumberAsync();
            DateTime now = DateTime.UtcNow;
            string? cleanUser = string.IsNullOrWhiteSpace(userName) ? null : userName.Trim();

            var challan = new DeliveryChallanModel
            {
                ChallanNumber = challanNumber,
                SalesOrderId = salesOrder?.SalesOrderId,
                CustomerId = dto.CustomerId,
                ChallanDate = dto.ChallanDate ?? now,
                Status = "Dispatched",
                VehicleNumber = string.IsNullOrWhiteSpace(dto.VehicleNumber) ? null : dto.VehicleNumber.Trim(),
                TransporterName = string.IsNullOrWhiteSpace(dto.TransporterName) ? null : dto.TransporterName.Trim(),
                DeliveryAddress = string.IsNullOrWhiteSpace(dto.DeliveryAddress) ? salesOrder?.DeliveryAddress : dto.DeliveryAddress.Trim(),
                Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim(),
                CreatedBy = userId,
                CreatedByName = cleanUser,
                CreatedAt = now,
                IsDeleted = false
            };

            _context.DeliveryChallans.Add(challan);
            await _context.SaveChangesAsync();

            foreach (var itemDto in dto.Items)
            {
                if (itemDto.Quantity <= 0)
                    throw new ArgumentException("Dispatch quantity must be at least 1.");

                var product = products[itemDto.ProductId];
                SalesOrderItem? linkedSoItem = null;
                if (itemDto.SalesOrderItemId.HasValue && itemDto.SalesOrderItemId.Value > 0)
                {
                    if (!soItemMap.TryGetValue(itemDto.SalesOrderItemId.Value, out linkedSoItem))
                        throw new KeyNotFoundException($"Sales order item #{itemDto.SalesOrderItemId.Value} not found.");

                    int orderedInt = (int)Math.Round(linkedSoItem.Quantity, MidpointRounding.AwayFromZero);
                    int remaining = Math.Max(0, orderedInt - linkedSoItem.DispatchedQty);
                    if (itemDto.Quantity > remaining)
                        throw new InvalidOperationException($"Dispatch quantity ({itemDto.Quantity}) exceeds remaining SO quantity ({remaining}) for '{product.ProductName}'.");
                }

                if (product.TrackStock)
                {
                    int physical = product.Stock ?? 0;
                    int reserved = Math.Max(0, product.ReservedStock);
                    int available = Math.Max(0, physical - reserved);
                    int releasedFromThisSo = linkedSoItem != null ? Math.Min(itemDto.Quantity, Math.Min(linkedSoItem.ReservedQty, reserved)) : 0;
                    int unreservedNeeded = itemDto.Quantity - releasedFromThisSo;

                    if (itemDto.Quantity > physical)
                        throw new InvalidOperationException($"Insufficient physical stock for '{product.ProductName}'. Physical: {physical}, Requested: {itemDto.Quantity}.");

                    if (unreservedNeeded > available)
                        throw new InvalidOperationException($"Insufficient unreserved available stock for '{product.ProductName}'. Available (unreserved): {available}, Needed beyond order reservation: {unreservedNeeded}.");

                    int nextPhysical = checked(physical - itemDto.Quantity);
                    product.Stock = nextPhysical;
                    product.ReservedStock = Math.Max(0, reserved - releasedFromThisSo);

                    if (linkedSoItem != null)
                    {
                        linkedSoItem.ReservedQty = Math.Max(0, linkedSoItem.ReservedQty - releasedFromThisSo);
                        linkedSoItem.DispatchedQty += itemDto.Quantity;
                    }

                    _context.InventoryTransactions.Add(new InventoryTransaction
                    {
                        ProductId = product.ProductId,
                        TransactionType = "Delivery Challan Dispatch",
                        Quantity = itemDto.Quantity,
                        PreviousStock = physical,
                        NewStock = nextPhysical,
                        ReferenceNo = challan.ChallanNumber,
                        ReferenceType = "DeliveryChallan",
                        DeliveryChallanId = challan.DeliveryChallanId,
                        SalesOrderId = salesOrder?.SalesOrderId,
                        Remarks = salesOrder != null
                            ? $"Dispatched against {salesOrder.SalesOrderNumber} via {challan.ChallanNumber}"
                            : $"Direct dispatch via {challan.ChallanNumber}",
                        CreatedBy = userId,
                        CreatedByName = cleanUser,
                        CreatedAt = now,
                        IsDeleted = false
                    });
                }
                else if (linkedSoItem != null)
                {
                    linkedSoItem.DispatchedQty += itemDto.Quantity;
                }

                _context.DeliveryChallanItems.Add(new DeliveryChallanItemModel
                {
                    DeliveryChallanId = challan.DeliveryChallanId,
                    SalesOrderItemId = linkedSoItem?.SalesOrderItemId,
                    ProductId = product.ProductId,
                    ItemCode = product.ItemCode,
                    ItemName = product.ProductName,
                    Quantity = itemDto.Quantity,
                    UnitRate = itemDto.UnitRate > 0 ? itemDto.UnitRate : product.StandardRate
                });
            }

            if (salesOrder != null)
            {
                bool allDispatched = soItemMap.Values
                    .Where(i => i.ProductId.HasValue && i.ProductId.Value > 0)
                    .All(i => i.DispatchedQty >= (int)Math.Round(i.Quantity, MidpointRounding.AwayFromZero));

                salesOrder.OrderStatus = allDispatched ? "Completed" : "Partially Dispatched";
                if (allDispatched || soItemMap.Values.All(i => i.ReservedQty <= 0))
                {
                    salesOrder.IsStockReserved = false;
                }
                salesOrder.UpdatedAt = now;
            }

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            _logger.LogInformation("Dispatched Delivery Challan {ChallanNumber}.", challan.ChallanNumber);
            return await MapToDtoAsync(challan);
        }

        public async Task<bool> CancelAsync(int id, int? userId, string? userName)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            var dc = await _context.DeliveryChallans
                .Include(d => d.Items)
                .FirstOrDefaultAsync(d => d.DeliveryChallanId == id && !d.IsDeleted);

            if (dc == null)
                return false;

            if (dc.Status.Equals("Cancelled", StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Delivery challan is already cancelled.");

            var distinctProductIds = dc.Items.Select(i => i.ProductId).Distinct().OrderBy(x => x).ToList();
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

            Dictionary<int, SalesOrderItem> soItems = new();
            CompanyPlatform.Core.Models.CRM.SalesOrder? salesOrder = null;
            if (dc.SalesOrderId.HasValue)
            {
                salesOrder = await _context.SalesOrders.FirstOrDefaultAsync(s => s.SalesOrderId == dc.SalesOrderId.Value && !s.IsDeleted);
                soItems = await _context.SalesOrderItems
                    .Where(i => i.SalesOrderId == dc.SalesOrderId.Value && !i.IsDeleted)
                    .ToDictionaryAsync(i => i.SalesOrderItemId);
            }

            foreach (var item in dc.Items)
            {
                if (products.TryGetValue(item.ProductId, out var product) && product.TrackStock)
                {
                    int prev = product.Stock ?? 0;
                    int next = checked(prev + item.Quantity);
                    product.Stock = next;

                    _context.InventoryTransactions.Add(new InventoryTransaction
                    {
                        ProductId = product.ProductId,
                        TransactionType = "Challan Cancelled Return",
                        Quantity = item.Quantity,
                        PreviousStock = prev,
                        NewStock = next,
                        ReferenceNo = dc.ChallanNumber,
                        ReferenceType = "DeliveryChallan",
                        DeliveryChallanId = dc.DeliveryChallanId,
                        SalesOrderId = dc.SalesOrderId,
                        Remarks = $"Stock restored due to cancellation of {dc.ChallanNumber}",
                        CreatedBy = userId,
                        CreatedByName = cleanUser,
                        CreatedAt = now,
                        IsDeleted = false
                    });
                }

                if (item.SalesOrderItemId.HasValue && soItems.TryGetValue(item.SalesOrderItemId.Value, out var soItem))
                {
                    soItem.DispatchedQty = Math.Max(0, soItem.DispatchedQty - item.Quantity);
                }
            }

            if (salesOrder != null && !salesOrder.OrderStatus.Equals("Cancelled", StringComparison.OrdinalIgnoreCase))
            {
                salesOrder.OrderStatus = soItems.Values.Any(i => i.DispatchedQty > 0) ? "Partially Dispatched" : "Pending";
                salesOrder.UpdatedAt = now;
            }

            dc.Status = "Cancelled";
            dc.UpdatedAt = now;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return true;
        }
    }
}

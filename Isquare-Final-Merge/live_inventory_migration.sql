-- =====================================================================
-- iSQUARE CRM - SAFE LIVE INVENTORY MIGRATION SCRIPT (IDEMPOTENT)
-- Database: db_ad2173_isquaredb
-- Safe to run multiple times: uses IF OBJECT_ID / COL_LENGTH / IF NOT EXISTS
-- Does NOT drop any tables or delete any existing live data!
-- =====================================================================

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    -- -----------------------------------------------------------------
    -- 1. Missing Columns on dbo.tbl_Product
    -- -----------------------------------------------------------------
    IF COL_LENGTH('dbo.tbl_Product', 'TrackStock') IS NULL
        ALTER TABLE dbo.tbl_Product ADD TrackStock BIT NOT NULL
            CONSTRAINT DF_tbl_Product_TrackStock DEFAULT 1;

    IF COL_LENGTH('dbo.tbl_Product', 'MinStock') IS NULL
        ALTER TABLE dbo.tbl_Product ADD MinStock INT NULL;

    IF COL_LENGTH('dbo.tbl_Product', 'ProductCategoryId') IS NULL
        ALTER TABLE dbo.tbl_Product ADD ProductCategoryId INT NULL;

    IF COL_LENGTH('dbo.tbl_Product', 'Model') IS NULL
        ALTER TABLE dbo.tbl_Product ADD Model NVARCHAR(100) NULL;

    IF COL_LENGTH('dbo.tbl_Product', 'Size') IS NULL
        ALTER TABLE dbo.tbl_Product ADD Size NVARCHAR(50) NULL;

    IF COL_LENGTH('dbo.tbl_Product', 'ReservedStock') IS NULL
        ALTER TABLE dbo.tbl_Product ADD ReservedStock INT NOT NULL
            CONSTRAINT DF_tbl_Product_ReservedStock DEFAULT 0;

    IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_tbl_Product_ProductCategoryId' AND object_id = OBJECT_ID('dbo.tbl_Product')
    )
        CREATE NONCLUSTERED INDEX IX_tbl_Product_ProductCategoryId
        ON dbo.tbl_Product(ProductCategoryId);

    IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_tbl_Product_ProductCategories_ProductCategoryId'
    )
    AND OBJECT_ID('dbo.ProductCategories', 'U') IS NOT NULL
        ALTER TABLE dbo.tbl_Product WITH CHECK
        ADD CONSTRAINT FK_tbl_Product_ProductCategories_ProductCategoryId
        FOREIGN KEY (ProductCategoryId) REFERENCES dbo.ProductCategories(ProductCategoryId)
        ON DELETE SET NULL;

    -- -----------------------------------------------------------------
    -- 2. Missing Columns on tbl_SalesOrder, tbl_SalesOrderItem, tbl_Invoice
    -- -----------------------------------------------------------------
    IF COL_LENGTH('dbo.tbl_SalesOrderItem', 'DispatchedQty') IS NULL
        ALTER TABLE dbo.tbl_SalesOrderItem ADD DispatchedQty INT NOT NULL
            CONSTRAINT DF_tbl_SalesOrderItem_DispatchedQty DEFAULT 0;

    IF COL_LENGTH('dbo.tbl_SalesOrderItem', 'ReservedQty') IS NULL
        ALTER TABLE dbo.tbl_SalesOrderItem ADD ReservedQty INT NOT NULL
            CONSTRAINT DF_tbl_SalesOrderItem_ReservedQty DEFAULT 0;

    IF COL_LENGTH('dbo.tbl_SalesOrder', 'IsStockReserved') IS NULL
        ALTER TABLE dbo.tbl_SalesOrder ADD IsStockReserved BIT NOT NULL
            CONSTRAINT DF_tbl_SalesOrder_IsStockReserved DEFAULT 0;

    IF OBJECT_ID('dbo.tbl_Invoice', 'U') IS NOT NULL
    BEGIN
        IF COL_LENGTH('dbo.tbl_Invoice', 'DeliveryChallanId') IS NULL
            ALTER TABLE dbo.tbl_Invoice ADD DeliveryChallanId INT NULL;

        IF COL_LENGTH('dbo.tbl_Invoice', 'SalesOrderId') IS NULL
            ALTER TABLE dbo.tbl_Invoice ADD SalesOrderId INT NULL;
    END

    -- -----------------------------------------------------------------
    -- 3. tbl_InventoryTransactions
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.tbl_InventoryTransactions', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_InventoryTransactions (
            TransactionId     INT IDENTITY(1,1) NOT NULL,
            ProductId         INT NOT NULL,
            TransactionType   NVARCHAR(50) NOT NULL,
            Quantity          INT NOT NULL,
            PreviousStock     INT NOT NULL,
            NewStock          INT NOT NULL,
            ReferenceNo       NVARCHAR(100) NULL,
            ReferenceType     NVARCHAR(40) NULL,
            QuotationId       INT NULL,
            InvoiceId         INT NULL,
            SalesOrderId      INT NULL,
            PurchaseOrderId   INT NULL,
            DeliveryChallanId INT NULL,
            Remarks           NVARCHAR(500) NULL,
            CreatedBy         INT NULL,
            CreatedByName     NVARCHAR(150) NULL,
            CreatedAt         DATETIME2 NOT NULL CONSTRAINT DF_tbl_InventoryTransactions_CreatedAt DEFAULT SYSUTCDATETIME(),
            IsDeleted         BIT NOT NULL CONSTRAINT DF_tbl_InventoryTransactions_IsDeleted DEFAULT 0,
            CONSTRAINT PK_tbl_InventoryTransactions PRIMARY KEY CLUSTERED (TransactionId),
            CONSTRAINT FK_tbl_InventoryTransactions_tbl_Product_ProductId
                FOREIGN KEY (ProductId) REFERENCES dbo.tbl_Product(ProductId) ON DELETE CASCADE
        );
        CREATE NONCLUSTERED INDEX IX_tbl_InventoryTransactions_ProductId
            ON dbo.tbl_InventoryTransactions(ProductId);
    END
    ELSE
    BEGIN
        IF COL_LENGTH('dbo.tbl_InventoryTransactions', 'ReferenceType') IS NULL
            ALTER TABLE dbo.tbl_InventoryTransactions ADD ReferenceType NVARCHAR(40) NULL;
        IF COL_LENGTH('dbo.tbl_InventoryTransactions', 'SalesOrderId') IS NULL
            ALTER TABLE dbo.tbl_InventoryTransactions ADD SalesOrderId INT NULL;
        IF COL_LENGTH('dbo.tbl_InventoryTransactions', 'PurchaseOrderId') IS NULL
            ALTER TABLE dbo.tbl_InventoryTransactions ADD PurchaseOrderId INT NULL;
        IF COL_LENGTH('dbo.tbl_InventoryTransactions', 'DeliveryChallanId') IS NULL
            ALTER TABLE dbo.tbl_InventoryTransactions ADD DeliveryChallanId INT NULL;
    END

    -- -----------------------------------------------------------------
    -- 4. tbl_InventoryScraps
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.tbl_InventoryScraps', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_InventoryScraps (
            ScrapId        INT IDENTITY(1,1) NOT NULL,
            ProductId      INT NOT NULL,
            Quantity       INT NOT NULL,
            PreviousStock  INT NOT NULL,
            NewStock       INT NOT NULL,
            Reason         NVARCHAR(500) NOT NULL,
            ScrappedBy     INT NULL,
            ScrappedByName NVARCHAR(150) NULL,
            ScrappedAt     DATETIME2 NOT NULL CONSTRAINT DF_tbl_InventoryScraps_ScrappedAt DEFAULT SYSUTCDATETIME(),
            IsDeleted      BIT NOT NULL CONSTRAINT DF_tbl_InventoryScraps_IsDeleted DEFAULT 0,
            CONSTRAINT PK_tbl_InventoryScraps PRIMARY KEY CLUSTERED (ScrapId),
            CONSTRAINT FK_tbl_InventoryScraps_tbl_Product_ProductId
                FOREIGN KEY (ProductId) REFERENCES dbo.tbl_Product(ProductId) ON DELETE CASCADE
        );
        CREATE NONCLUSTERED INDEX IX_tbl_InventoryScraps_ProductId
            ON dbo.tbl_InventoryScraps(ProductId);
    END

    -- -----------------------------------------------------------------
    -- 5. tbl_DeliveryChallans & tbl_DeliveryChallanItems
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.tbl_DeliveryChallans', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_DeliveryChallans (
            DeliveryChallanId INT IDENTITY(1,1) NOT NULL,
            ChallanNumber     NVARCHAR(50) NOT NULL,
            SalesOrderId      INT NULL,
            CustomerId        INT NOT NULL,
            ChallanDate       DATETIME2 NOT NULL,
            Status            NVARCHAR(40) NOT NULL,
            VehicleNumber     NVARCHAR(100) NULL,
            TransporterName   NVARCHAR(150) NULL,
            DeliveryAddress   NVARCHAR(300) NULL,
            Remarks           NVARCHAR(500) NULL,
            CreatedBy         INT NULL,
            CreatedByName     NVARCHAR(150) NULL,
            CreatedAt         DATETIME2 NOT NULL,
            UpdatedAt         DATETIME2 NULL,
            IsDeleted         BIT NOT NULL,
            CONSTRAINT PK_tbl_DeliveryChallans PRIMARY KEY CLUSTERED (DeliveryChallanId),
            CONSTRAINT FK_tbl_DeliveryChallans_tbl_Company_CustomerId
                FOREIGN KEY (CustomerId) REFERENCES dbo.tbl_Company(CompanyId) ON DELETE CASCADE,
            CONSTRAINT FK_tbl_DeliveryChallans_tbl_SalesOrder_SalesOrderId
                FOREIGN KEY (SalesOrderId) REFERENCES dbo.tbl_SalesOrder(SalesOrderId)
        );
        CREATE UNIQUE NONCLUSTERED INDEX IX_tbl_DeliveryChallans_ChallanNumber
            ON dbo.tbl_DeliveryChallans(ChallanNumber) WHERE [IsDeleted] = 0;
        CREATE NONCLUSTERED INDEX IX_tbl_DeliveryChallans_CustomerId
            ON dbo.tbl_DeliveryChallans(CustomerId);
        CREATE NONCLUSTERED INDEX IX_tbl_DeliveryChallans_SalesOrderId
            ON dbo.tbl_DeliveryChallans(SalesOrderId);
    END

    IF OBJECT_ID('dbo.tbl_DeliveryChallanItems', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_DeliveryChallanItems (
            DeliveryChallanItemId INT IDENTITY(1,1) NOT NULL,
            DeliveryChallanId     INT NOT NULL,
            SalesOrderItemId      INT NULL,
            ProductId             INT NOT NULL,
            ItemCode              NVARCHAR(50) NOT NULL,
            ItemName              NVARCHAR(200) NOT NULL,
            Quantity              INT NOT NULL,
            UnitRate              DECIMAL(18,2) NOT NULL,
            CONSTRAINT PK_tbl_DeliveryChallanItems PRIMARY KEY CLUSTERED (DeliveryChallanItemId),
            CONSTRAINT FK_tbl_DeliveryChallanItems_tbl_DeliveryChallans_DeliveryChallanId
                FOREIGN KEY (DeliveryChallanId) REFERENCES dbo.tbl_DeliveryChallans(DeliveryChallanId) ON DELETE CASCADE,
            CONSTRAINT FK_tbl_DeliveryChallanItems_tbl_Product_ProductId
                FOREIGN KEY (ProductId) REFERENCES dbo.tbl_Product(ProductId) ON DELETE CASCADE
        );
        CREATE NONCLUSTERED INDEX IX_tbl_DeliveryChallanItems_DeliveryChallanId
            ON dbo.tbl_DeliveryChallanItems(DeliveryChallanId);
        CREATE NONCLUSTERED INDEX IX_tbl_DeliveryChallanItems_ProductId
            ON dbo.tbl_DeliveryChallanItems(ProductId);
    END

    -- -----------------------------------------------------------------
    -- 6. tbl_InventoryReturns
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.tbl_InventoryReturns', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_InventoryReturns (
            ReturnId      INT IDENTITY(1,1) NOT NULL,
            ReturnNumber  NVARCHAR(50) NOT NULL,
            ReturnType    NVARCHAR(30) NOT NULL,
            ProductId     INT NOT NULL,
            Quantity      INT NOT NULL,
            PreviousStock INT NOT NULL,
            NewStock      INT NOT NULL,
            PartyName     NVARCHAR(200) NULL,
            ReferenceNo   NVARCHAR(100) NULL,
            Reason        NVARCHAR(500) NOT NULL,
            CreatedBy     INT NULL,
            CreatedByName NVARCHAR(150) NULL,
            CreatedAt     DATETIME2 NOT NULL,
            IsDeleted     BIT NOT NULL,
            CONSTRAINT PK_tbl_InventoryReturns PRIMARY KEY CLUSTERED (ReturnId),
            CONSTRAINT FK_tbl_InventoryReturns_tbl_Product_ProductId
                FOREIGN KEY (ProductId) REFERENCES dbo.tbl_Product(ProductId) ON DELETE CASCADE
        );
        CREATE UNIQUE NONCLUSTERED INDEX IX_tbl_InventoryReturns_ReturnNumber
            ON dbo.tbl_InventoryReturns(ReturnNumber) WHERE [IsDeleted] = 0;
        CREATE NONCLUSTERED INDEX IX_tbl_InventoryReturns_ProductId
            ON dbo.tbl_InventoryReturns(ProductId);
    END

    -- -----------------------------------------------------------------
    -- 7. tbl_InventorySamples
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.tbl_InventorySamples', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_InventorySamples (
            SampleId           INT IDENTITY(1,1) NOT NULL,
            SampleNumber       NVARCHAR(50) NOT NULL,
            ProductId          INT NOT NULL,
            CustomerId         INT NULL,
            CustomerName       NVARCHAR(200) NOT NULL,
            Quantity           INT NOT NULL,
            ReturnedQuantity   INT NOT NULL,
            IssueDate          DATETIME2 NOT NULL,
            ExpectedReturnDate DATETIME2 NULL,
            ReturnedDate       DATETIME2 NULL,
            Status             NVARCHAR(40) NOT NULL,
            Remarks            NVARCHAR(500) NULL,
            CreatedBy          INT NULL,
            CreatedByName      NVARCHAR(150) NULL,
            CreatedAt          DATETIME2 NOT NULL,
            IsDeleted          BIT NOT NULL,
            CONSTRAINT PK_tbl_InventorySamples PRIMARY KEY CLUSTERED (SampleId),
            CONSTRAINT FK_tbl_InventorySamples_tbl_Product_ProductId
                FOREIGN KEY (ProductId) REFERENCES dbo.tbl_Product(ProductId) ON DELETE CASCADE
        );
        CREATE UNIQUE NONCLUSTERED INDEX IX_tbl_InventorySamples_SampleNumber
            ON dbo.tbl_InventorySamples(SampleNumber) WHERE [IsDeleted] = 0;
        CREATE NONCLUSTERED INDEX IX_tbl_InventorySamples_ProductId
            ON dbo.tbl_InventorySamples(ProductId);
    END

    -- -----------------------------------------------------------------
    -- 8. tbl_PurchaseOrders & tbl_PurchaseOrderItems
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.tbl_PurchaseOrders', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_PurchaseOrders (
            PurchaseOrderId      INT IDENTITY(1,1) NOT NULL,
            PurchaseOrderNumber  NVARCHAR(50) NOT NULL,
            SupplierName         NVARCHAR(200) NOT NULL,
            SupplierContact      NVARCHAR(50) NULL,
            SupplierEmail        NVARCHAR(150) NULL,
            OrderDate            DATETIME2 NOT NULL,
            ExpectedDeliveryDate DATETIME2 NULL,
            Status               NVARCHAR(40) NOT NULL,
            Subtotal             DECIMAL(18,2) NOT NULL,
            TaxAmount            DECIMAL(18,2) NOT NULL,
            GrandTotal           DECIMAL(18,2) NOT NULL,
            Remarks              NVARCHAR(500) NULL,
            CreatedBy            INT NULL,
            CreatedByName        NVARCHAR(150) NULL,
            CreatedAt            DATETIME2 NOT NULL,
            UpdatedAt            DATETIME2 NULL,
            IsDeleted            BIT NOT NULL,
            CONSTRAINT PK_tbl_PurchaseOrders PRIMARY KEY CLUSTERED (PurchaseOrderId)
        );
        CREATE UNIQUE NONCLUSTERED INDEX IX_tbl_PurchaseOrders_PurchaseOrderNumber
            ON dbo.tbl_PurchaseOrders(PurchaseOrderNumber) WHERE [IsDeleted] = 0;
    END

    IF OBJECT_ID('dbo.tbl_PurchaseOrderItems', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_PurchaseOrderItems (
            PurchaseOrderItemId INT IDENTITY(1,1) NOT NULL,
            PurchaseOrderId     INT NOT NULL,
            ProductId           INT NOT NULL,
            ItemCode            NVARCHAR(50) NOT NULL,
            ItemName            NVARCHAR(200) NOT NULL,
            OrderedQty          INT NOT NULL,
            ReceivedQty         INT NOT NULL,
            UnitRate            DECIMAL(18,2) NOT NULL,
            GstRate             DECIMAL(5,2) NOT NULL,
            LineTotal           DECIMAL(18,2) NOT NULL,
            CONSTRAINT PK_tbl_PurchaseOrderItems PRIMARY KEY CLUSTERED (PurchaseOrderItemId),
            CONSTRAINT FK_tbl_PurchaseOrderItems_tbl_Product_ProductId
                FOREIGN KEY (ProductId) REFERENCES dbo.tbl_Product(ProductId) ON DELETE CASCADE,
            CONSTRAINT FK_tbl_PurchaseOrderItems_tbl_PurchaseOrders_PurchaseOrderId
                FOREIGN KEY (PurchaseOrderId) REFERENCES dbo.tbl_PurchaseOrders(PurchaseOrderId) ON DELETE CASCADE
        );
        CREATE NONCLUSTERED INDEX IX_tbl_PurchaseOrderItems_ProductId
            ON dbo.tbl_PurchaseOrderItems(ProductId);
        CREATE NONCLUSTERED INDEX IX_tbl_PurchaseOrderItems_PurchaseOrderId
            ON dbo.tbl_PurchaseOrderItems(PurchaseOrderId);
    END

    -- -----------------------------------------------------------------
    -- 9. tbl_StockAudits & tbl_StockAuditItems
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.tbl_StockAudits', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_StockAudits (
            StockAuditId  INT IDENTITY(1,1) NOT NULL,
            AuditNumber   NVARCHAR(50) NOT NULL,
            AuditDate     DATETIME2 NOT NULL,
            Status        NVARCHAR(30) NOT NULL,
            AdjustStock   BIT NOT NULL,
            Notes         NVARCHAR(500) NULL,
            AuditedBy     INT NULL,
            AuditedByName NVARCHAR(150) NULL,
            CreatedAt     DATETIME2 NOT NULL,
            IsDeleted     BIT NOT NULL,
            CONSTRAINT PK_tbl_StockAudits PRIMARY KEY CLUSTERED (StockAuditId)
        );
        CREATE UNIQUE NONCLUSTERED INDEX IX_tbl_StockAudits_AuditNumber
            ON dbo.tbl_StockAudits(AuditNumber) WHERE [IsDeleted] = 0;
    END

    IF OBJECT_ID('dbo.tbl_StockAuditItems', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.tbl_StockAuditItems (
            StockAuditItemId INT IDENTITY(1,1) NOT NULL,
            StockAuditId     INT NOT NULL,
            ProductId        INT NOT NULL,
            SystemStock      INT NOT NULL,
            PhysicalCount    INT NOT NULL,
            Variance         INT NOT NULL,
            Remarks          NVARCHAR(300) NULL,
            CONSTRAINT PK_tbl_StockAuditItems PRIMARY KEY CLUSTERED (StockAuditItemId),
            CONSTRAINT FK_tbl_StockAuditItems_tbl_Product_ProductId
                FOREIGN KEY (ProductId) REFERENCES dbo.tbl_Product(ProductId) ON DELETE CASCADE,
            CONSTRAINT FK_tbl_StockAuditItems_tbl_StockAudits_StockAuditId
                FOREIGN KEY (StockAuditId) REFERENCES dbo.tbl_StockAudits(StockAuditId) ON DELETE CASCADE
        );
        CREATE NONCLUSTERED INDEX IX_tbl_StockAuditItems_ProductId
            ON dbo.tbl_StockAuditItems(ProductId);
        CREATE NONCLUSTERED INDEX IX_tbl_StockAuditItems_StockAuditId
            ON dbo.tbl_StockAuditItems(StockAuditId);
    END

    -- -----------------------------------------------------------------
    -- 10. Record migrations in __EFMigrationsHistory (so future Publish works)
    -- -----------------------------------------------------------------
    IF OBJECT_ID('dbo.__EFMigrationsHistory', 'U') IS NOT NULL
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory WHERE MigrationId = '20261221072432_intialsetup')
            INSERT INTO dbo.__EFMigrationsHistory (MigrationId, ProductVersion)
            VALUES ('20261221072432_intialsetup', '8.0.0');

        IF NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory WHERE MigrationId = '20261221091850_AddInventoryPhase2To4')
            INSERT INTO dbo.__EFMigrationsHistory (MigrationId, ProductVersion)
            VALUES ('20261221091850_AddInventoryPhase2To4', '8.0.0');

        IF NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory WHERE MigrationId = '20261221101056_FixDeliveryChallanCustomerFk')
            INSERT INTO dbo.__EFMigrationsHistory (MigrationId, ProductVersion)
            VALUES ('20261221101056_FixDeliveryChallanCustomerFk', '8.0.0');
    END

    COMMIT TRANSACTION;
    PRINT 'SUCCESS: All Inventory tables, columns, indexes, and migration history updated safely.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

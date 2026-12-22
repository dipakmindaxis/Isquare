import type { RouteObject } from "react-router-dom";
import QuotationDashboard from "../pages/QuotationDashboard";
import QuotationList from "../pages/QuotationList";
import CreateQuotation from "../pages/CreateQuotation";
import QuotationDetails from "../pages/QuotationDetails";
import QuotationRevisionList from "../pages/QuotationRevisionList";
import QuotationApprovalList from "../pages/QuotationApprovalList";
import QuotationDefaults from "../pages/QuotationDefaults";
import CompanyProfile from "../pages/CompanyProfile";
import ProductMaster from "../pages/ProductMaster";
import InventoryMaster from "../pages/InventoryMaster";
import PurchaseOrderMaster from "../pages/PurchaseOrderMaster";
import SalesOrderMaster from "../pages/SalesOrderMaster";
import DeliveryChallanMaster from "../pages/DeliveryChallanMaster";
import QuotationStatusMaster from "../pages/QuotationStatusMaster";

export const quotationRoutes: RouteObject[] = [
  // Quotation Management
  {
    path: "quotations/dashboard",
    element: <QuotationDashboard />,
  },
  {
    path: "quotations",
    element: <QuotationList />,
  },
  {
    path: "quotations/list",
    element: <QuotationList />,
  },
  {
    path: "quotations/create",
    element: <CreateQuotation />,
  },
  {
    path: "quotations/:id",
    element: <QuotationDetails />,
  },
  {
    path: "quotations/:id/edit",
    element: <CreateQuotation />,
  },
  {
    path: "quotations/revisions",
    element: <QuotationRevisionList />,
  },
  {
    path: "quotations/approvals",
    element: <QuotationApprovalList />,
  },

  // Masters
  {
    path: "quotation-defaults",
    element: <QuotationDefaults />,
  },
  {
    path: "quotations/defaults",
    element: <QuotationDefaults />,
  },
  {
    path: "company-profile",
    element: <CompanyProfile />,
  },
  {
    path: "products",
    element: <ProductMaster />,
  },
  {
    path: "inventory",
    element: <InventoryMaster />,
  },
  {
    path: "purchase-orders",
    element: <PurchaseOrderMaster />,
  },
  {
    path: "sales-orders",
    element: <SalesOrderMaster />,
  },
  {
    path: "delivery-challans",
    element: <DeliveryChallanMaster />,
  },
  {
    path: "quotation-status",
    element: <QuotationStatusMaster />,
  },
];

export default quotationRoutes;

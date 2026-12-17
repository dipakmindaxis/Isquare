import React, { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Plus,
  Search,
  Filter,
  Eye,
  Edit,
  Trash2,
  FileSpreadsheet,
  RotateCcw,
  RefreshCw,
  ShoppingCart,
  UploadCloud,
  Download,
  Mail,
  FileText,
  Clock,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { SearchableSelect } from "../../../Components/Common/SearchableSelect";
import { toast } from "sonner";
import {
  quotationService,
  quotationApprovalService,
  quotationRevisionService,
  salesOrderService,
  masterDataService,
  getApiErrorMessage,
} from "../services/quotationService";
import type {
  Quotation,
  QuotationApproval,
  QuotationCustomerResponseDto,
  SalesOrder,
} from "../models/quotationModels";
import type { Customer, DirectorItem, EmployeeSelectItem } from "../../RSM/Pages/Customer/Types/CustomerTypes";
import type { EnquiryDto, MasterItem } from "../../RSM/Pages/Enquiry/Types/EnquiryTypes";
import { getEnquiries } from "../../RSM/Pages/Enquiry/Services/EnquiryService";
import { getBdeUsers } from "../../RSM/Pages/Enquiry/Services/EnquiryMasterDataService";
import { getDirectors, getEmployees } from "../../RSM/Pages/Customer/Services/CustomerMasterDataService";
import { getActiveQuotationStatuses, type QuotationStatusItem } from "../services/quotationStatusService";
import { formatINR, getEffectiveApprovalStatus } from "../utils/quotationCalculations";
import QuotationStatusBadge from "../components/QuotationStatusBadge";
import ConfirmationModal from "../../../Components/Common/ConfirmationModal";
import SendQuotationEmailModal from "../components/SendQuotationEmailModal";
import { exportToExcel } from "../../../Utils/exportToExcel";
import UploadCustomerQuotationModal from "../components/UploadCustomerQuotationModal";
import {
  isCustomerFormatQuotation,
  downloadOriginalCustomerQuotation,
} from "../utils/customerQuotationStorage";

export const QuotationList: React.FC = () => {
  const navigate = useNavigate();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [approvals, setApprovals] = useState<QuotationApproval[]>([]);
  const [customerResponses, setCustomerResponses] = useState<QuotationCustomerResponseDto[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryDto[]>([]);
  const [directors, setDirectors] = useState<DirectorItem[]>([]);
  const [bdeUsers, setBdeUsers] = useState<MasterItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [quotationStatusMaster, setQuotationStatusMaster] = useState<QuotationStatusItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const resolveCustomerName = (q: Quotation): string => {
    const match = customers.find(
      (c) => Number(c.customerId || c.companyId || 0) === Number(q.customerId)
    );
    if (match?.companyName) {
      return match.companyName;
    }
    if (q.customerName && !q.customerName.startsWith("Customer #")) {
      return q.customerName;
    }
    return (
      match?.customerName ||
      q.customerName ||
      `Customer #${q.customerId}`
    );
  };

  const resolveEnquiryRef = (q: Quotation): string => {
    if (q.enquiryRef && q.enquiryRef.trim()) {
      const match = q.enquiryRef.match(/(ENQ-[A-Za-z0-9-]+)/i);
      if (match) return match[1];
      return q.enquiryRef.split(" - ")[0].trim();
    }
    if (q.enquiryId && Number(q.enquiryId) > 0) {
      return `ENQ-${String(q.enquiryId).padStart(3, "0")}`;
    }
    return "—";
  };

  // Filters & Search
  const [searchText, setSearchText] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [approvalFilter, setApprovalFilter] = useState<string>("All");
  const [selectedDirector, setSelectedDirector] = useState<string>("");
  const [selectedSalesUser, setSelectedSalesUser] = useState<string>("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [isFiltersExpanded, setIsFiltersExpanded] = useState<boolean>(false);
  const [quickFilter, setQuickFilter] = useState<
    "ALL" | "PENDING" | "LAST_3_MONTHS" | "WON_ACCEPTED"
  >("ALL");

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  // Modals state
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);

  // Revision Modal State
  const [revisionModalOpen, setRevisionModalOpen] = useState<boolean>(false);
  const [emailModalOpen, setEmailModalOpen] = useState<boolean>(false);
  const [revisionReason, setRevisionReason] = useState<string>("");
  const [isSubmittingRevision, setIsSubmittingRevision] = useState<boolean>(false);
  const [convertingQuotationId, setConvertingQuotationId] = useState<number | null>(null);
  const convertingQuotationIds = useRef(new Set<number>());

  const resolveEmailResponseStatus = (quotationId: number): string => {
    const matches = customerResponses
      .filter((r) => Number(r.quotationId) === Number(quotationId))
      .sort((a, b) => {
        const ta = new Date(a.createdAt).getTime() || 0;
        const tb = new Date(b.createdAt).getTime() || 0;
        if (tb !== ta) return tb - ta;
        return b.quotationCustomerResponseId - a.quotationCustomerResponseId;
      });

    if (matches.length === 0) return "Not Sent";
    const latest = matches[0];
    const status = (latest.responseStatus || "").trim();
    if (status === "Accepted" || status === "Rejected" || status === "Pending") {
      return status;
    }
    return "Not Sent";
  };

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [
        quotes,
        allApprovals,
        custs,
        allResponses,
        enqs,
        dirs,
        bdes,
        emps,
        qStatuses,
      ] = await Promise.all([
        quotationService.getAll(),
        quotationApprovalService.getAll(),
        masterDataService.getCustomers(),
        quotationService.getAllCustomerResponses().catch(() => []),
        getEnquiries().catch(() => []),
        getDirectors().catch(() => []),
        getBdeUsers().catch(() => []),
        getEmployees().catch(() => []),
        getActiveQuotationStatuses().catch(() => []),
      ]);
      setQuotations(quotes);
      setApprovals(allApprovals);
      setCustomers(custs);
      setCustomerResponses(allResponses);
      setEnquiries(Array.isArray(enqs) ? enqs : []);
      setDirectors(Array.isArray(dirs) ? dirs : []);
      setBdeUsers(Array.isArray(bdes) ? bdes : []);
      setEmployees(Array.isArray(emps) ? emps : []);
      setQuotationStatusMaster(Array.isArray(qStatuses) ? qStatuses : []);
    } catch (e) {
      console.error("Failed to load quotations:", e);
      toast.error("Failed to fetch quotations from API");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const enquiryMap = useMemo(() => {
    const m = new Map<number, EnquiryDto>();
    enquiries.forEach((e) => m.set(e.enquiryId, e));
    return m;
  }, [enquiries]);

  const customerMap = useMemo(() => {
    const m = new Map<number, Customer>();
    customers.forEach((c) => {
      const cid = Number(c.customerId || c.companyId || 0);
      if (cid > 0) m.set(cid, c);
    });
    return m;
  }, [customers]);

  const directorOptions = useMemo(() => {
    const map = new Map<string, { key: string; id: number | null; name: string }>();
    const addDir = (id: number | null | undefined, name: string | null | undefined) => {
      const clean = (name || "").trim();
      if (!clean || clean === "-") return;
      const key = clean.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { key, id: id && id > 0 ? id : null, name: clean });
      } else if (id && id > 0 && !existing.id) {
        existing.id = id;
      }
    };
    directors
      .filter((d) => d.isActive)
      .forEach((d) => addDir(Number(d.directorId || 0) || null, d.directorName));
    employees.forEach((emp) => {
      if ((emp.designation || "").toLowerCase().includes("director")) {
        addDir(emp.id, emp.fullName);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [directors, employees]);

  const salesUserOptions = useMemo(() => {
    const map = new Map<
      string,
      { key: string; id: number | null; name: string; directorKey: string | null; directorId: number | null }
    >();
    const addSu = (
      id: number | null | undefined,
      name: string | null | undefined,
      dirId: number | null | undefined,
      dirName: string | null | undefined,
    ) => {
      const clean = (name || "").trim();
      if (!clean || clean === "-") return;
      const key = clean.toLowerCase();
      const dirClean = (dirName || "").trim();
      const dirKey = dirClean && dirClean !== "-" ? dirClean.toLowerCase() : null;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          id: id && id > 0 ? id : null,
          name: clean,
          directorKey: dirKey,
          directorId: dirId && dirId > 0 ? dirId : null,
        });
      } else {
        if (id && id > 0 && !existing.id) existing.id = id;
        if (dirKey && !existing.directorKey) existing.directorKey = dirKey;
        if (dirId && dirId > 0 && !existing.directorId) existing.directorId = dirId;
      }
    };
    employees.forEach((emp) =>
      addSu(emp.id, emp.fullName, emp.reportingTo, emp.reportingToName),
    );
    bdeUsers.forEach((b) => addSu(b.id, b.name, null, null));
    enquiries.forEach((e) =>
      addSu(e.bdeUserId, e.bdeUserName, e.salesManagerId, e.salesManagerName),
    );
    quotations.forEach((q) =>
      addSu(q.salesExecutiveId, q.salesExecutiveName, q.directorId, q.directorName),
    );
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, bdeUsers, enquiries, quotations]);

  const selectedDirectorObj = useMemo(
    () => directorOptions.find((d) => d.key === selectedDirector) || null,
    [directorOptions, selectedDirector],
  );

  const filteredSalesUserOptions = useMemo(() => {
    if (!selectedDirector) return salesUserOptions;
    return salesUserOptions.filter((u) => {
      if (u.directorKey && u.directorKey === selectedDirector) return true;
      if (selectedDirectorObj?.id && u.directorId && u.directorId === selectedDirectorObj.id) {
        return true;
      }
      return false;
    });
  }, [salesUserOptions, selectedDirector, selectedDirectorObj]);

  const resolveSalesExecName = (q: Quotation): string => {
    if (q.salesExecutiveName && q.salesExecutiveName.trim()) {
      return q.salesExecutiveName.trim();
    }
    const enq = q.enquiryId ? enquiryMap.get(Number(q.enquiryId)) : null;
    if (enq?.bdeUserName && enq.bdeUserName.trim()) {
      return enq.bdeUserName.trim();
    }
    const cust = q.customerId ? customerMap.get(Number(q.customerId)) : null;
    if (cust?.bdeUserName && cust.bdeUserName.trim()) {
      return cust.bdeUserName.trim();
    }
    return "-";
  };

  const resolveDirectorInfo = (
    q: Quotation,
  ): { id: number | null; name: string } => {
    if (q.directorName && q.directorName.trim()) {
      return { id: q.directorId ?? null, name: q.directorName.trim() };
    }
    const enq = q.enquiryId ? enquiryMap.get(Number(q.enquiryId)) : null;
    if (enq?.salesManagerName && enq.salesManagerName.trim()) {
      return { id: enq.salesManagerId ?? null, name: enq.salesManagerName.trim() };
    }
    const cust = q.customerId ? customerMap.get(Number(q.customerId)) : null;
    if (cust?.directorName && cust.directorName.trim()) {
      return { id: cust.directorId ?? null, name: cust.directorName.trim() };
    }
    const execName = resolveSalesExecName(q).toLowerCase();
    if (execName && execName !== "-") {
      const su = salesUserOptions.find((u) => u.key === execName);
      if (su?.directorKey) {
        const dirObj = directorOptions.find((d) => d.key === su.directorKey);
        return { id: su.directorId ?? dirObj?.id ?? null, name: dirObj?.name || su.directorKey };
      }
    }
    return { id: q.directorId ?? null, name: "-" };
  };

  const customerOptions = useMemo(() => {
    return customers
      .map((c) => ({
        value: String(c.customerId || c.companyId || 0),
        label: c.companyName || c.customerName || `Customer #${c.customerId}`,
      }))
      .filter((opt) => opt.value !== "0")
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [customers]);

  const statusFilterOptions = useMemo(() => {
    const names = new Map<string, string>();
    quotationStatusMaster.forEach((s) => {
      const clean = s.quotationStatusName.trim();
      if (clean && !names.has(clean.toLowerCase())) {
        names.set(clean.toLowerCase(), clean);
      }
    });
    quotations.forEach((q) => {
      const emailResp = resolveEmailResponseStatus(q.quotationId).trim();
      if (
        (emailResp.toLowerCase() === "accepted" || emailResp.toLowerCase() === "rejected") &&
        !names.has(emailResp.toLowerCase())
      ) {
        names.set(emailResp.toLowerCase(), emailResp);
      }
    });
    return [
      { value: "All", label: "All Statuses" },
      ...Array.from(names.values()).map((n) => ({ value: n, label: n })),
    ];
  }, [quotationStatusMaster, quotations, customerResponses]);

  const handleResetFilters = () => {
    setSearchText("");
    setStatusFilter("All");
    setApprovalFilter("All");
    setSelectedDirector("");
    setSelectedSalesUser("");
    setSelectedCustomerId("");
    setFromDate("");
    setToDate("");
    setQuickFilter("ALL");
    setCurrentPage(1);
  };

  const handleQuickFilterSelect = (
    next: "ALL" | "PENDING" | "LAST_3_MONTHS" | "WON_ACCEPTED"
  ) => {
    setQuickFilter((prev) => (prev === next && next !== "ALL" ? "ALL" : next));
    setCurrentPage(1);
  };

  const isWonOrAcceptedQuotation = (q: Quotation): boolean => {
    const st = (q.status || "").trim().toLowerCase();
    const emailSt = resolveEmailResponseStatus(q.quotationId).trim().toLowerCase();
    return st === "won" || st === "win" || st === "accepted" || emailSt === "accepted";
  };

  const isPendingQuotation = (q: Quotation): boolean => {
    if (isWonOrAcceptedQuotation(q)) return false;
    const st = (q.status || "").trim().toLowerCase();
    const emailSt = resolveEmailResponseStatus(q.quotationId).trim().toLowerCase();
    if (
      st === "lost" ||
      st === "rejected" ||
      st === "expired" ||
      st === "cancelled" ||
      emailSt === "rejected"
    ) {
      return false;
    }
    return true;
  };

  const isLast3MonthsQuotation = (q: Quotation): boolean => {
    if (!q.quotationDate) return false;
    const d = new Date(q.quotationDate);
    if (Number.isNaN(d.getTime())) return false;
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 3);
    cutoff.setHours(0, 0, 0, 0);
    return d >= cutoff;
  };

  const stats = useMemo(() => {
    const total = quotations.length;
    const pending = quotations.filter((q) => isPendingQuotation(q)).length;
    const last3Months = quotations.filter((q) => isLast3MonthsQuotation(q)).length;
    const wonAccepted = quotations.filter((q) => isWonOrAcceptedQuotation(q)).length;
    return { total, pending, last3Months, wonAccepted };
  }, [quotations, customerResponses]);

  // Filtered List
  const filteredQuotations = useMemo(() => {
    const searchLower = searchText.toLowerCase().trim();
    const fromBoundary = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    const toBoundary = toDate ? new Date(`${toDate}T23:59:59.999`) : null;

    return quotations.filter((q) => {
      const qNum = (q.quotationNumber || `QT-${q.quotationId}`).toLowerCase();
      const custName = resolveCustomerName(q).toLowerCase();
      const enq = resolveEnquiryRef(q).toLowerCase();
      const dirInfo = resolveDirectorInfo(q);
      const dirNameLower = dirInfo.name.toLowerCase();
      const execName = resolveSalesExecName(q);
      const execNameLower = execName.toLowerCase();

      const matchesSearch =
        !searchLower ||
        qNum.includes(searchLower) ||
        custName.includes(searchLower) ||
        enq.includes(searchLower) ||
        dirNameLower.includes(searchLower) ||
        execNameLower.includes(searchLower);

      const effApproval = getEffectiveApprovalStatus(q, approvals);
      const effApprovalLower = effApproval.trim().toLowerCase();
      const filterLower = statusFilter.trim().toLowerCase();
      const qStatusLower = (q.status || "").trim().toLowerCase();
      const emailRespLower = resolveEmailResponseStatus(q.quotationId).trim().toLowerCase();

      const normalizeApprove = (val: string) =>
        val === "approve" ? "approved" : val;
      const normFilter = normalizeApprove(filterLower);

      const matchesStatus =
        statusFilter === "All" ||
        normalizeApprove(qStatusLower) === normFilter ||
        normalizeApprove(effApprovalLower) === normFilter ||
        normalizeApprove(emailRespLower) === normFilter;

      const matchesApproval =
        approvalFilter === "All" ||
        effApprovalLower === approvalFilter.toLowerCase();

      const matchesCustomer =
        !selectedCustomerId || String(q.customerId) === selectedCustomerId;

      const matchesDirector = (() => {
        if (!selectedDirector) return true;
        const hasExplicitDirector =
          (dirInfo.name !== "-" && dirInfo.name.trim() !== "") ||
          Boolean(dirInfo.id && dirInfo.id > 0);
        if (hasExplicitDirector) {
          if (dirNameLower === selectedDirector) return true;
          if (selectedDirectorObj?.id && dirInfo.id === selectedDirectorObj.id) {
            return true;
          }
          return false;
        }
        const su = salesUserOptions.find((u) => u.key === execNameLower);
        if (su) {
          if (su.directorKey === selectedDirector) return true;
          if (selectedDirectorObj?.id && su.directorId === selectedDirectorObj.id) {
            return true;
          }
        }
        return false;
      })();

      const matchesSalesUser =
        !selectedSalesUser ||
        execNameLower === selectedSalesUser ||
        dirNameLower === selectedSalesUser;

      let matchesDate = true;
      if (fromBoundary || toBoundary) {
        const recDate = q.quotationDate ? new Date(q.quotationDate) : null;
        if (!recDate || Number.isNaN(recDate.getTime())) {
          matchesDate = false;
        } else {
          if (fromBoundary && recDate < fromBoundary) matchesDate = false;
          if (toBoundary && recDate > toBoundary) matchesDate = false;
        }
      }

      const matchesQuickFilter =
        quickFilter === "ALL" ||
        (quickFilter === "PENDING" && isPendingQuotation(q)) ||
        (quickFilter === "LAST_3_MONTHS" && isLast3MonthsQuotation(q)) ||
        (quickFilter === "WON_ACCEPTED" && isWonOrAcceptedQuotation(q));

      return (
        matchesQuickFilter &&
        matchesSearch &&
        matchesStatus &&
        matchesApproval &&
        matchesCustomer &&
        matchesDirector &&
        matchesSalesUser &&
        matchesDate
      );
    });
  }, [
    quotations,
    customers,
    approvals,
    customerResponses,
    quickFilter,
    searchText,
    statusFilter,
    approvalFilter,
    selectedCustomerId,
    selectedDirector,
    selectedDirectorObj,
    selectedSalesUser,
    fromDate,
    toDate,
    enquiryMap,
    customerMap,
    salesUserOptions,
    directorOptions,
  ]);

  // Paginated List
  const totalPages = Math.max(1, Math.ceil(filteredQuotations.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedQuotations = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredQuotations.slice(start, start + itemsPerPage);
  }, [filteredQuotations, safePage, itemsPerPage]);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "...")[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) pages.push("...");
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push("...");
    pages.push(totalPages);
    return pages;
  }, [safePage, totalPages]);

  const handleDeleteConfirm = async () => {
    if (!selectedQuotation) return;
    try {
      await quotationService.delete(selectedQuotation.quotationId);
      toast.success(`Quotation ${selectedQuotation.quotationNumber || `#${selectedQuotation.quotationId}`} deleted`);
      setQuotations((prev) =>
        prev.filter((q) => q.quotationId !== selectedQuotation.quotationId)
      );
      setDeleteModalOpen(false);
      setSelectedQuotation(null);
    } catch (e) {
      toast.error("Failed to delete quotation");
    }
  };

  const handleCreateRevisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuotation) return;
    if (!revisionReason.trim()) {
      toast.error("Please enter a revision reason");
      return;
    }

    setIsSubmittingRevision(true);
    try {
      await quotationRevisionService.create({
        quotationId: selectedQuotation.quotationId,
        revisionReason: revisionReason,
      });
      toast.success(`Revision snapshot created for ${selectedQuotation.quotationNumber || `#${selectedQuotation.quotationId}`}`);
      setRevisionModalOpen(false);
      setRevisionReason("");
      setSelectedQuotation(null);
      fetchData();
    } catch (err) {
      toast.error("Failed to create revision snapshot");
    } finally {
      setIsSubmittingRevision(false);
    }
  };

  const handleConvertToSalesOrder = async (quote: Quotation) => {
    if (convertingQuotationIds.current.has(quote.quotationId)) return;
    convertingQuotationIds.current.add(quote.quotationId);
    setConvertingQuotationId(quote.quotationId);

    try {
      const existingOrder = await salesOrderService.getByQuotation(
        quote.quotationId,
      );
      if (existingOrder) {
        toast.info(
          `This quotation is already linked to Sales Order ${existingOrder.salesOrderNumber || `#${existingOrder.salesOrderId}`
          }.`,
        );
        return;
      }

      const newOrder = await salesOrderService.create({
        quotationId: quote.quotationId,
        customerId: quote.customerId,
        expectedDeliveryDate: quote.validUntil
          ? new Date(quote.validUntil).toISOString()
          : "",
        paymentTerms: quote.paymentTermsName || "",
        deliveryAddress: "Standard Customer Address",
        remarks: `Converted from Quotation ${quote.quotationNumber || `#${quote.quotationId}`}`,
      });
      let order: SalesOrder | null = newOrder ?? null;
      if (!order?.salesOrderId) {
        try {
          order =
            (await salesOrderService.getByQuotation(quote.quotationId)) ||
            null;
        } catch (lookupError) {
          console.error("Created Sales Order but could not retrieve it:", lookupError);
          toast.error(
            "Sales Order creation succeeded, but its ID could not be confirmed. Check Sales Orders before retrying.",
          );
          fetchData();
          return;
        }
      }
      if (!order?.salesOrderId) {
        toast.error(
          "Sales Order creation succeeded, but the API did not return its ID and the order could not be found. Check Sales Orders before retrying.",
        );
        fetchData();
        return;
      }
      toast.success(
        `Converted to Sales Order ${order.salesOrderNumber || `#${order.salesOrderId}`
        }`,
      );
      fetchData();
    } catch (err) {
      console.error("Failed to convert quotation to sales order:", err);
      const errorData = axios.isAxiosError(err) ? err.response?.data : null;
      const errorStatus = axios.isAxiosError(err) ? err.response?.status : null;
      toast.error(
        getApiErrorMessage(errorData) ||
        (errorStatus === 409
          ? "The quotation conflicts with an existing Sales Order or is not eligible for conversion."
          : "Failed to convert quotation to sales order."),
      );
    } finally {
      convertingQuotationIds.current.delete(quote.quotationId);
      setConvertingQuotationId(null);
    }
  };

  const handleExportExcel = () => {
    if (filteredQuotations.length === 0) {
      toast.warning("No quotation data available to export.");
      return;
    }

    const dataToExport = filteredQuotations.map((q) => ({
      "Quotation Number": q.quotationNumber || `QT-${q.quotationId}`,
      Revision: `R${q.revisionNumber}`,
      Customer: resolveCustomerName(q),
      "Director Name": resolveDirectorInfo(q).name,
      "Sales Executive": resolveSalesExecName(q),
      "Enquiry Reference": resolveEnquiryRef(q),
      Date: q.quotationDate ? new Date(q.quotationDate).toLocaleDateString("en-IN") : "—",
      "Taxable Amount": q.taxableAmount,
      "GST Amount": q.taxAmount,
      "Grand Total": q.grandTotal,
      Status: q.status || "Draft",
      "Approval Status": getEffectiveApprovalStatus(q, approvals),
      "Email Approval": resolveEmailResponseStatus(q.quotationId),
    }));

    exportToExcel(dataToExport, "Quotations_List", "Quotations");
  };

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-full space-y-6">
      {/* Listing Header & Actions matching Enquiry Module */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
            All Quotations
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
            title="Refresh list"
          >
            <RefreshCw size={15} className={isLoading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
          >
            <FileSpreadsheet size={15} className="text-emerald-600" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
            title="Upload customer-formatted Excel quotation"
          >
            <UploadCloud size={15} className="text-blue-600" />
            <span>Upload Quotation</span>
          </button>
          <Link
            to="/rsm/quotations/create"
            className="rounded-xl bg-[#00234a] hover:bg-[#FF7900] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(0,35,74,0.18)] transition cursor-pointer flex items-center gap-2"
          >
            <Plus size={14} />
            <span>Create Quotation</span>
          </Link>
        </div>
      </div>

      {/* Analytics / Summary Cards (Clickable to Filter, matching Enquiry Module) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => handleQuickFilterSelect("ALL")}
          className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${quickFilter === "ALL"
              ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
              : "border-gray-100"
            }`}
        >
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl shrink-0">
            <FileText size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
              Total Quotations
            </p>
            <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickFilterSelect("PENDING")}
          className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${quickFilter === "PENDING"
              ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
              : "border-gray-100"
            }`}
        >
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl shrink-0">
            <Clock size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
              Pending Quotations
            </p>
            <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickFilterSelect("LAST_3_MONTHS")}
          className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${quickFilter === "LAST_3_MONTHS"
              ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
              : "border-gray-100"
            }`}
        >
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <Calendar size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
              Last 3 Months Quotations
            </p>
            <p className="text-2xl font-bold text-indigo-600">{stats.last3Months}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickFilterSelect("WON_ACCEPTED")}
          className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${quickFilter === "WON_ACCEPTED"
              ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
              : "border-gray-100"
            }`}
        >
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
            <CheckCircle2 size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
              Won / Accepted Quotations
            </p>
            <p className="text-2xl font-bold text-emerald-600">{stats.wonAccepted}</p>
          </div>
        </button>
      </div>

      {/* Filter and Search Bar matching Enquiry Module */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-3 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by Quotation #, Company, Director or Enquiry..."
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm text-slate-700 placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-48">
              <SearchableSelect
                value={selectedDirector}
                onChange={(val) => {
                  const nextDir = val ? String(val) : "";
                  setSelectedDirector(nextDir);
                  if (nextDir && selectedSalesUser) {
                    const dirObj = directorOptions.find((d) => d.key === nextDir) || null;
                    const su = salesUserOptions.find((u) => u.key === selectedSalesUser);
                    const stillValid =
                      su &&
                      (su.directorKey === nextDir ||
                        Boolean(dirObj?.id && su.directorId === dirObj.id));
                    if (!stillValid) setSelectedSalesUser("");
                  }
                  setCurrentPage(1);
                }}
                options={[
                  { value: "", label: "All Directors" },
                  ...directorOptions.map((d) => ({ value: d.key, label: d.name })),
                ]}
                placeholder="All Directors"
                isClearable={false}
                minHeight="36px"
                className="text-sm font-medium text-slate-700"
              />
            </div>

            <div className="w-40">
              <SearchableSelect
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val ? String(val) : "All");
                  setCurrentPage(1);
                }}
                options={statusFilterOptions}
                placeholder="All Statuses"
                isClearable={false}
                minHeight="36px"
                className="text-sm font-medium text-slate-700"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsFiltersExpanded((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-sm font-semibold transition cursor-pointer ${isFiltersExpanded || selectedCustomerId || selectedSalesUser || fromDate || toDate
                  ? "border-[#FF7900] bg-orange-50 text-[#FF7900]"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
            >
              <Filter size={14} />
              <span>Filters</span>
              {(selectedCustomerId || selectedSalesUser || fromDate || toDate) && (
                <span className="w-2 h-2 rounded-full bg-[#FF7900]" />
              )}
            </button>

            <div className="text-sm text-slate-500 font-medium">
              Showing <span className="font-bold text-gray-800">{filteredQuotations.length}</span> records
            </div>

            {(searchText ||
              statusFilter !== "All" ||
              approvalFilter !== "All" ||
              selectedDirector ||
              selectedSalesUser ||
              selectedCustomerId ||
              fromDate ||
              toDate) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  Reset
                </button>
              )}
          </div>
        </div>

        {isFiltersExpanded && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-gray-100">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Company</label>
              <SearchableSelect
                value={selectedCustomerId}
                onChange={(val) => {
                  setSelectedCustomerId(val ? String(val) : "");
                  setCurrentPage(1);
                }}
                options={[
                  { value: "", label: "All Companies" },
                  ...customerOptions,
                ]}
                placeholder="All Companies"
                isClearable={false}
                minHeight="36px"
                className="text-sm font-medium text-slate-700"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sales Executive</label>
              <SearchableSelect
                value={selectedSalesUser}
                onChange={(val) => {
                  setSelectedSalesUser(val ? String(val) : "");
                  setCurrentPage(1);
                }}
                options={[
                  { value: "", label: "All Sales Executives" },
                  ...filteredSalesUserOptions.map((u) => ({ value: u.key, label: u.name })),
                ]}
                placeholder="All Sales Executives"
                isClearable={false}
                minHeight="36px"
                className="text-sm font-medium text-slate-700"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full h-[36px] px-2.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full h-[36px] px-2.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Table with Customer Master Orange Header */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#FF7900] text-white text-[13px] font-semibold uppercase tracking-wider">
                <th className="p-3.5 border-r border-[#e06800]">Quotation #</th>
                <th className="p-3.5 w-20 text-center border-r border-[#e06800]">Rev</th>
                <th className="p-3.5 border-r border-[#e06800]">Customer Name</th>
                <th className="p-3.5 border-r border-[#e06800]">Director Name</th>
                <th className="p-3.5 border-r border-[#e06800]">Enquiry Ref</th>
                <th className="p-3.5 border-r border-[#e06800]">Date</th>
                <th className="p-3.5 text-right border-r border-[#e06800]">Grand Total (₹)</th>
                <th className="p-3.5 text-center border-r border-[#e06800]">Status</th>
                <th className="p-3.5 text-center border-r border-[#e06800]">Approval</th>
                <th className="p-3.5 text-center border-r border-[#e06800]">Email Approval</th>
                <th className="p-3.5 text-right w-44">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={11} className="p-10 text-center text-gray-400 font-medium">
                    Loading quotations from server...
                  </td>
                </tr>
              ) : paginatedQuotations.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-10 text-center text-gray-400 font-medium">
                    No quotations match the filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedQuotations.map((q) => (
                  <tr key={q.quotationId} className="hover:bg-[#f0f7ff] transition duration-150 min-h-[54px]">
                    <td className="p-3.5 font-semibold text-gray-900 border-r border-gray-100">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link
                          to={`/rsm/quotations/${q.quotationId}`}
                          className="hover:text-[#FF7900] transition"
                        >
                          {q.quotationNumber || `QT-${q.quotationId}`}
                        </Link>
                        {isCustomerFormatQuotation(q.quotationId, q) && (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
                            title="Preserved customer Excel quotation"
                          >
                            <FileSpreadsheet size={10} className="text-amber-700" />
                            <span>Customer Excel</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3.5 text-center border-r border-gray-100">
                      <span className="px-2 py-0.5 rounded-full bg-orange-50 text-[#FF7900] border border-[#FF7900]/20 font-semibold text-xs">
                        R{q.revisionNumber}
                      </span>
                    </td>
                    <td className="p-3.5 font-medium text-gray-800 border-r border-gray-100">
                      {resolveCustomerName(q)}
                    </td>
                    <td className="p-3.5 text-gray-700 font-medium border-r border-gray-100">
                      {resolveDirectorInfo(q).name}
                    </td>
                    <td className="p-3.5 text-gray-600 font-medium border-r border-gray-100">
                      {resolveEnquiryRef(q)}
                    </td>
                    <td className="p-3.5 text-gray-600 font-medium border-r border-gray-100">
                      {q.quotationDate
                        ? new Date(q.quotationDate).toLocaleDateString("en-IN")
                        : "—"}
                    </td>
                    <td className="p-3.5 text-right font-semibold text-gray-900 border-r border-gray-100">
                      {formatINR(q.grandTotal)}
                    </td>
                    <td className="p-3.5 text-center border-r border-gray-100">
                      <QuotationStatusBadge status={q.status} />
                    </td>
                    <td className="p-3.5 text-center border-r border-gray-100">
                      <QuotationStatusBadge
                        status={getEffectiveApprovalStatus(q, approvals)}
                        type="approval"
                      />
                    </td>
                    <td className="p-3.5 text-center border-r border-gray-100">
                      <QuotationStatusBadge
                        status={resolveEmailResponseStatus(q.quotationId)}
                        type="emailResponse"
                      />
                    </td>
                    <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => navigate(`/rsm/quotations/${q.quotationId}`)}
                        className="p-2 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-600 rounded-lg transition shadow-xs inline-flex items-center justify-center cursor-pointer"
                        title="View Details"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedQuotation(q);
                          setEmailModalOpen(true);
                        }}
                        className="p-2 bg-sky-50 hover:bg-[#052B50] hover:text-white text-[#052B50] rounded-lg transition shadow-xs inline-flex items-center justify-center cursor-pointer"
                        title="Send Quotation Email"
                      >
                        <Mail size={14} />
                      </button>
                      {isCustomerFormatQuotation(q.quotationId, q) && (
                        <button
                          onClick={() => {
                            const ok = downloadOriginalCustomerQuotation(q.quotationId);
                            if (ok) {
                              toast.success("Downloaded original customer quotation file");
                            } else {
                              toast.error("Original customer file not found");
                            }
                          }}
                          className="p-2 bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-700 rounded-lg transition shadow-xs inline-flex items-center justify-center cursor-pointer"
                          title="Download Original Customer Excel File"
                        >
                          <Download size={14} />
                        </button>
                      )}
                      <button
                        onClick={() => navigate(`/rsm/quotations/${q.quotationId}/edit`)}
                        className="p-2 bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-600 rounded-lg transition shadow-xs inline-flex items-center justify-center cursor-pointer"
                        title="Edit Quotation"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedQuotation(q);
                          setRevisionModalOpen(true);
                        }}
                        className="p-2 bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-600 rounded-lg transition shadow-xs inline-flex items-center justify-center cursor-pointer"
                        title="Create Revision (+R)"
                      >
                        <RotateCcw size={14} />
                      </button>
                      <button
                        onClick={() => handleConvertToSalesOrder(q)}
                        disabled={convertingQuotationId === q.quotationId}
                        className="p-2 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-600 rounded-lg transition shadow-xs inline-flex items-center justify-center disabled:cursor-wait disabled:opacity-50 cursor-pointer"
                        title="Convert to Sales Order"
                      >
                        <ShoppingCart
                          size={14}
                          className={
                            convertingQuotationId === q.quotationId
                              ? "animate-pulse"
                              : ""
                          }
                        />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedQuotation(q);
                          setDeleteModalOpen(true);
                        }}
                        className="p-2 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 rounded-lg transition shadow-xs inline-flex items-center justify-center cursor-pointer"
                        title="Delete Quotation"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar (Numbered pages + Rows per page, no arrow-only buttons) */}
        <div className="p-4 border-t border-gray-100 bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-gray-500">Rows per page:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#FF7900] cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
            <span className="text-gray-500">
              Showing{" "}
              <strong className="text-slate-700">
                {filteredQuotations.length === 0 ? 0 : (safePage - 1) * itemsPerPage + 1}
              </strong>
              {" – "}
              <strong className="text-slate-700">
                {Math.min(safePage * itemsPerPage, filteredQuotations.length)}
              </strong>{" "}
              of <strong className="text-slate-700">{filteredQuotations.length}</strong> (Page{" "}
              {safePage} of {totalPages})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-slate-700 font-semibold hover:bg-gray-100 disabled:opacity-40 transition cursor-pointer"
            >
              Prev
            </button>
            {pageNumbers.map((pg, idx) =>
              pg === "..." ? (
                <span key={`ellipsis-${idx}`} className="px-1.5 text-gray-400">
                  ...
                </span>
              ) : (
                <button
                  key={pg}
                  type="button"
                  onClick={() => setCurrentPage(pg)}
                  className={`min-w-[30px] px-2 py-1.5 rounded-lg border font-semibold transition cursor-pointer ${
                    pg === safePage
                      ? "border-[#FF7900] bg-[#FF7900] text-white shadow-2xs"
                      : "border-gray-200 bg-white text-slate-700 hover:bg-gray-100"
                  }`}
                >
                  {pg}
                </button>
              ),
            )}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-slate-700 font-semibold hover:bg-gray-100 disabled:opacity-40 transition cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={deleteModalOpen}
        title="Delete Quotation"
        message={`Are you sure you want to delete quotation ${selectedQuotation?.quotationNumber || `#${selectedQuotation?.quotationId}`
          }? This operation is permanent.`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmButtonVariant="danger"
        onConfirm={handleDeleteConfirm}
        onClose={() => {
          setDeleteModalOpen(false);
          setSelectedQuotation(null);
        }}
      />

      {/* Create Revision Modal */}
      {revisionModalOpen && selectedQuotation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between bg-[#FF7900] text-white px-6 py-4">
              <h3 className="text-base font-bold text-white">
                Create Revision Snapshot
              </h3>
              <button
                onClick={() => setRevisionModalOpen(false)}
                className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-600">
                Creating a revision will archive the current snapshot of{" "}
                <span className="font-bold text-[#00234a]">
                  {selectedQuotation.quotationNumber || `QT-${selectedQuotation.quotationId}`} (R{selectedQuotation.revisionNumber})
                </span>{" "}
                into the revision history table.
              </p>

              <form onSubmit={handleCreateRevisionSubmit} className="space-y-4">
                <div>
                  <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                    Revision Reason <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="e.g. Scope adjustment as per client request, rate discount applied."
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    className="w-full text-sm p-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500]"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setRevisionModalOpen(false)}
                    className="px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 bg-gray-50 border border-gray-200 rounded-xl transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingRevision}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#00234a] hover:bg-[#FF7900] rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmittingRevision ? "Creating..." : "Confirm Revision"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Upload Customer Quotation Modal */}
      <UploadCustomerQuotationModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => {
          fetchData();
        }}
      />

      {/* Send Quotation Email Modal */}
      <SendQuotationEmailModal
        isOpen={emailModalOpen}
        onClose={() => {
          setEmailModalOpen(false);
          setSelectedQuotation(null);
        }}
        quotation={selectedQuotation}
        defaultEmail={
          selectedQuotation
            ? (customers.find(
              (c) =>
                Number(c.customerId || (c as any).companyId) ===
                Number(selectedQuotation.customerId)
            ) as any)?.email || ""
/*  */ : ""
        }
        customerName={selectedQuotation ? resolveCustomerName(selectedQuotation) : ""}
        onEmailSent={() => {
          fetchData();
        }}
      />
    </div>
  );
};

export default QuotationList;

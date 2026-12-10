import React, { useEffect, useState } from "react";
import { X, Loader2, FileText, Phone, Building, Briefcase, IndianRupee, Layers, Calendar, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { getNextEnquiryNumber, createEnquiry, uploadEnquiryDocument } from "../Services/EnquiryService";
import {
  getEnquiryTypes, getEnquirySources, getProductCategories, getUOMs, getPlacesOfSupply,
  getCurrencies, getEnquiryStatuses, getEnquiryStages, getEnquiryPriorities, getTerritories,
  getLostReasons, getDepartments, getActivityTypes, getSalesManagers, getBdeUsers
} from "../Services/EnquiryMasterDataService";
import { getCustomers, getCustomerById } from "../../Customer/Services/CustomerService";
import { getIndustries, getCustomerAreas, getPaymentTerms, getDirectors, getBdeUsers as getCustomerBdeUsers, getEmployees } from "../../Customer/Services/CustomerMasterDataService";
import { getDepartments as getHrmsDepartments, getDesignations as getHrmsDesignations } from "../../../../HRMS/Services/MasterDataService";
import { getAllPaymentTerms } from "../../Master/PaymentTerm/Services/PaymentTermService";
import { getAllContacts, getContactsByCompanyId } from "../../Master/Contact/Services/ContactService";
import type {
  Customer,
  CustomerAreaItem,
  DirectorItem,
  IndustryItem,
} from "../../Customer/Types/CustomerTypes";
import type { PaymentTerm } from "../../Recruitment/PaymentTerm/Services/PaymentTermService";
import type {
  EnquiryCreatePayload,
  EnquiryCustomerInfo,
  EnquiryFormState,
  EnquiryMastersState,
  MasterItem,
} from "../Types/EnquiryTypes";
import {
  buildPrimaryContactFromCustomer,
  consolidateContactDepartments,
  consolidateContactDesignations,
  consolidatePaymentTerms,
  consolidateSalesUsers,
  enrichCustomerForEnquiry,
  extractEnquiryApiError,
  mapContactsToOptions,
  mapCustomersToOptions,
  sanitizeEnquiryPayload,
  type EnquiryContactOption,
} from "../Services/EnquiryFormHelpers";
import { buttonStyles } from "../../../../../Components/Common/buttonStyles";
import { SearchableSelect } from "../../../../../Components/Common/SearchableSelect";

interface AddEnquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AddEnquiryModal: React.FC<AddEnquiryModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Form State
  const [formData, setFormData] = useState<EnquiryFormState>({
    enquiryDate: new Date().toISOString().split("T")[0],
    enquiryNumber: "",
  });

  // Master Data States
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [contacts, setContacts] = useState<EnquiryContactOption[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<EnquiryContactOption[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [bdeUsersList, setBdeUsersList] = useState<MasterItem[]>([]);
  const [industriesList, setIndustriesList] = useState<IndustryItem[]>([]);
  const [areasList, setAreasList] = useState<CustomerAreaItem[]>([]);
  const [paymentTermsList, setPaymentTermsList] = useState<Array<PaymentTerm | MasterItem>>([]);
  const [directorsList, setDirectorsList] = useState<DirectorItem[]>([]);
  const [contactDepartments, setContactDepartments] = useState<MasterItem[]>([]);
  const [contactDesignations, setContactDesignations] = useState<MasterItem[]>([]);

  const [masters, setMasters] = useState<EnquiryMastersState>({
    types: [], sources: [], categories: [], uoms: [], places: [], currencies: [], statuses: [], stages: [],
    priorities: [], territories: [], lostReasons: [], departments: [], activities: [], paymentTerms: [],
    salesManagers: []
  });

  const [selectedCustomerInfo, setSelectedCustomerInfo] = useState<EnquiryCustomerInfo | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen]);

  const loadInitialData = async () => {
    setIsLoading(true);
    try {
      const [
        nextNumber, custRes, contRes, termsRes, customerPaymentTermsRes,
        types, sources, categories, uoms, places, currencies,
        statuses, stages, priorities, territories, lostReasons, departments, activities,
        salesManagersRes, bdeUsersRes, customerBdeRes, employeesRes, industriesRes, areasRes, directorsRes,
        hrmsDepartmentsRes, hrmsDesignationsRes
      ] = await Promise.all([
        getNextEnquiryNumber().catch(() => ""),
        getCustomers().catch(() => []),
        getAllContacts().catch(() => []),
        getAllPaymentTerms().catch(() => []),
        getPaymentTerms().catch(() => []),
        getEnquiryTypes(), getEnquirySources(), getProductCategories(), getUOMs(), getPlacesOfSupply(), getCurrencies(),
        getEnquiryStatuses(), getEnquiryStages(), getEnquiryPriorities(), getTerritories(), getLostReasons(), getDepartments(), getActivityTypes().catch(() => []),
        getSalesManagers().catch(() => []),
        getBdeUsers().catch(() => []),
        getCustomerBdeUsers().catch(() => []),
        getEmployees().catch(() => []),
        getIndustries().catch(() => []),
        getCustomerAreas().catch(() => []),
        getDirectors().catch(() => []),
        getHrmsDepartments().catch(() => []),
        getHrmsDesignations().catch(() => [])
      ]);

      setFormData({ enquiryDate: new Date().toISOString().split("T")[0], enquiryNumber: nextNumber });
      setSelectedCustomerInfo(null);
      setFilteredContacts([]);
      setCustomers(custRes);
      setContacts(contRes);

      setBdeUsersList(consolidateSalesUsers(bdeUsersRes || [], customerBdeRes || [], employeesRes || []));
      setIndustriesList(industriesRes || []);
      setAreasList(areasRes || []);

      const { combinedRaw, normalized: normalizedPaymentTerms } = consolidatePaymentTerms(
        termsRes,
        customerPaymentTermsRes
      );
      setPaymentTermsList(combinedRaw as Array<PaymentTerm | MasterItem>);
      setDirectorsList(directorsRes || []);

      setMasters({
        types, sources, categories, uoms, places, currencies, statuses, stages,
        priorities, territories, lostReasons, departments, activities,
        paymentTerms: normalizedPaymentTerms,
        salesManagers: salesManagersRes
      });

      setContactDepartments(consolidateContactDepartments(departments || [], hrmsDepartmentsRes || []));
      setContactDesignations(consolidateContactDesignations(hrmsDesignationsRes || []));

    } catch (error) {
      toast.error("Failed to load initial data.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCustomerChange = async (selectedVal: string | number | null) => {
    const custId = selectedVal ? Number(selectedVal) : "";
    setFormData((prev) => ({
      ...prev,
      customerId: custId,
      contactId: "",
      contactName: "",
      departmentName: "",
      designation: "",
      contactMobile: "",
      contactEmail: ""
    }));

    if (custId) {
      let cust = customers.find(c => c.customerId === custId);
      try {
        const fullCust = await getCustomerById(custId);
        if (fullCust) {
          cust = { ...cust, ...fullCust };
        }
      } catch { }

      const enrichedCust = enrichCustomerForEnquiry(cust, {
        industriesList,
        areasList,
        paymentTermsList,
        normalizedPaymentTerms: masters.paymentTerms,
        directorsList,
        salesManagers: masters.salesManagers,
        bdeUsersList,
      });

      const bdeId = Number(enrichedCust.bdeUserId || 0);
      const bdeName = enrichedCust.bdeUserName && enrichedCust.bdeUserName !== "-" ? enrichedCust.bdeUserName : "";
      if (bdeId && bdeName) {
        setBdeUsersList(prev => {
          if (!prev.some(b => Number(b.id) === bdeId)) {
            return [{ id: bdeId, name: bdeName, code: "" }, ...prev];
          }
          return prev;
        });
      }

      setSelectedCustomerInfo(enrichedCust);

      const ptId = Number(cust?.paymentTermsId ?? cust?.paymentTermId ?? 0);
      const arId = Number(cust?.customerAreaId ?? 0);
      const smId = Number(enrichedCust.salesManagerId || 0);
      const smName = enrichedCust.salesManagerName && enrichedCust.salesManagerName !== "-" ? enrichedCust.salesManagerName : "";

      // Auto-fill commercial & assignment details from customer master
      setFormData((prev) => ({
        ...prev,
        paymentTermId: ptId || "",
        salesTerritoryId: arId || prev.salesTerritoryId,
        directorId: smId || prev.directorId,
        directorName: smName || prev.directorName,
        salesManagerId: smId || prev.salesManagerId,
        salesManagerName: smName || prev.salesManagerName,
        bdeUserId: bdeId || prev.bdeUserId,
        bdeUserName: bdeName || prev.bdeUserName
      }));

      // Extract primary contact details from Customer Master
      const primaryContact = buildPrimaryContactFromCustomer(cust, custId);

      // Auto-fill Section 2 immediately from customer basic details
      setFormData((prev) => ({
        ...prev,
        contactId: 0,
        contactName: primaryContact.fullName,
        departmentName: primaryContact.department || "",
        designation: primaryContact.designation === "Primary Contact" ? "" : (primaryContact.designation || ""),
        contactMobile: primaryContact.mobileNo || "",
        contactEmail: primaryContact.emailAddress || ""
      }));

      // Fetch contacts for selected customer using existing API
      setIsLoadingContacts(true);
      try {
        let customerContacts = await getContactsByCompanyId(custId);
        if (!customerContacts || customerContacts.length === 0) {
          customerContacts = contacts.filter((c) => Number(c.companyId) === Number(custId));
        }

        const activeContacts = (customerContacts || []).filter((c) => c.isActive !== false && !c.isDeleted);
        const combinedContacts: EnquiryContactOption[] = [
          primaryContact,
          ...activeContacts.filter((c) => c.contactId > 0 && c.fullName?.toLowerCase() !== primaryContact.fullName.toLowerCase())
        ];
        setFilteredContacts(combinedContacts);
      } catch (err) {
        console.error("Error loading customer contacts:", err);
        setFilteredContacts([primaryContact]);
      } finally {
        setIsLoadingContacts(false);
      }
    } else {
      setSelectedCustomerInfo(null);
      setFilteredContacts([]);
      setFormData((prev) => ({
        ...prev,
        paymentTermId: "",
        customerCreditLimit: "",
        salesManagerId: "",
        salesManagerName: "",
        bdeUserId: "",
        bdeUserName: ""
      }));
    }
  };

  const handleContactChange = (selectedVal: string | number | null) => {
    if (selectedVal === "" || selectedVal === null || selectedVal === undefined) {
      setFormData((prev) => ({
        ...prev,
        contactId: "",
        contactName: "",
        departmentName: "",
        designation: "",
        contactMobile: "",
        contactEmail: ""
      }));
      return;
    }

    const contId = Number(selectedVal);
    const contact = filteredContacts.find(c => Number(c.contactId) === contId);
    if (contact) {
      const dept = contact.department || contact.departmentName || "";
      const desig = (contact.isPrimary && !contact.designation) ? "" : (contact.designation || contact.designationName || "");
      setFormData((prev) => ({
        ...prev,
        contactId: contId,
        contactName: contact.fullName || "",
        departmentName: dept,
        designation: desig,
        contactMobile: contact.mobileNo || "",
        contactEmail: contact.emailAddress || ""
      }));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setIsUploading(true);
      try {
        const res = await uploadEnquiryDocument(e.target.files[0]);
        setFormData((prev) => ({ ...prev, documentFilePath: res.filePath, documentName: res.originalName }));
        toast.success("Document uploaded successfully");
      } catch {
        toast.error("Failed to upload document");
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.enquiryTypeId) {
      toast.error("Please select an Enquiry Type.");
      return;
    }
    if (!formData.enquirySourceId) {
      toast.error("Please select an Enquiry Source.");
      return;
    }
    if (!formData.customerId) {
      toast.error("Please select a Customer.");
      return;
    }
    if (!formData.productCategoryId) {
      toast.error("Please select a Product Category.");
      return;
    }
    if (!formData.enquiryStatusId) {
      toast.error("Please select an Enquiry Status.");
      return;
    }
    if (!formData.enquiryStageId) {
      toast.error("Please select an Enquiry Stage.");
      return;
    }
    if (!formData.enquiryPriorityId) {
      toast.error("Please select an Enquiry Priority.");
      return;
    }

    const selectedStatus = masters.statuses.find(s => s.id === Number(formData.enquiryStatusId));
    if (selectedStatus?.name.toLowerCase() === "lost" && !formData.lostReasonId) {
      toast.error("Lost Reason is mandatory when Status is 'Lost'.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = sanitizeEnquiryPayload(formData) as unknown as EnquiryCreatePayload;
      await createEnquiry(payload);
      toast.success("Enquiry Created Successfully!");
      onSuccess();
      onClose();
    } catch (error: unknown) {
      toast.error(extractEnquiryApiError(error, "Failed to create enquiry."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const customerOptions = mapCustomersToOptions(customers);

  const contactOptions = mapContactsToOptions(filteredContacts);

  const departmentOptions = contactDepartments.map((d) => ({
    value: d.name,
    label: d.name
  }));

  const designationOptions = contactDesignations.map((d) => ({
    value: d.name,
    label: d.name
  }));

  const toOptions = (items: MasterItem[]) =>
    items.map((item) => ({ value: item.id, label: item.name }));

  const setSelectField = (
    field: keyof EnquiryFormState,
    val: string | number | null | undefined
  ) => {
    setFormData((prev) => ({
      ...prev,
      [field]: val === "" || val === null || val === undefined ? "" : Number(val),
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden mb-8 animate-in slide-in-from-top-4 duration-300">

      {/* Form Top Bar - Matches Customer Form */}
      <div className="flex justify-between items-center bg-[#FF7900] text-white px-6 py-4 shrink-0 border-b border-[#e06800]">
        <div className="flex items-center gap-2.5">
          <FileText size={20} className="text-white" />
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight">
            Create New Enquiry
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-white/80 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition shrink-0 cursor-pointer"
          title="Back to Enquiries List"
        >
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white">
        <div className="p-6 sm:p-8 space-y-8">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-24 text-[#FF7900]">
              <Loader2 className="animate-spin mb-3 text-[#FF7900]" size={36} />
              <p className="text-sm font-semibold text-gray-700">Loading form master data...</p>
            </div>
          ) : (
            <div className="space-y-8 animate-in fade-in duration-300">

              {/* 01. Enquiry Basic Details */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <FileText size={16} /> Section 1 - Enquiry Basic Details
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Enquiry Number</label>
                    <input type="text" readOnly value={formData.enquiryNumber} className="w-full border border-gray-200 rounded-lg px-4 py-2.5 bg-gray-100 text-gray-600 text-sm cursor-not-allowed select-none font-medium" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Enquiry Date <span className="text-red-500">*</span></label>
                    <input type="date" required name="enquiryDate" value={formData.enquiryDate} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Enquiry Type <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      name="enquiryTypeId"
                      value={formData.enquiryTypeId || ""}
                      onChange={(val) => setSelectField("enquiryTypeId", val)}
                      options={toOptions(masters.types)}
                      placeholder="Select Enquiry Type"
                      isClearable={false}
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Enquiry Source <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      name="enquirySourceId"
                      value={formData.enquirySourceId || ""}
                      onChange={(val) => setSelectField("enquirySourceId", val)}
                      options={toOptions(masters.sources)}
                      placeholder="Select Enquiry Source"
                      isClearable={false}
                      className="text-sm"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Company Name <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      name="customerId"
                      value={formData.customerId || ""}
                      onChange={handleCustomerChange}
                      options={customerOptions}
                      placeholder="Select Company Name"
                      isClearable={false}
                      className="text-sm font-medium"
                    />
                  </div>
                </div>

                {/* Inherited Customer Details Box */}
                {selectedCustomerInfo && (
                  <div className="mt-4 bg-blue-50/50 border border-blue-100 rounded-lg p-4 animate-in fade-in duration-300">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-y-3 gap-x-4 text-xs">
                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">Code</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.customerCode || "-"}</span></div>
                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">Company Name</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.companyName || selectedCustomerInfo.customerName || "-"}</span></div>
                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">GSTIN</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.gstin || "-"}</span></div>
                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">PAN</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.pan || "-"}</span></div>
                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">Industry</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.industryName || "-"}</span></div>

                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">Area</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.customerAreaName || "-"}</span></div>
                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">Sales Manager</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.salesManagerName || "-"}</span></div>
                      <div><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">BDE</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.bdeUserName || "-"}</span></div>
                      <div className="sm:col-span-2 md:col-span-2"><span className="text-gray-400 block uppercase text-[9px] font-bold tracking-wider">Payment Terms</span><span className="font-semibold text-gray-800">{selectedCustomerInfo.paymentTermName || "-"}</span></div>
                    </div>
                    <p className="text-[10px] text-gray-400 italic mt-3 border-t border-blue-100 pt-2">Automatically inherited from Customer Master.</p>
                  </div>
                )}
              </div>

              {/* 02. Enquiry Contact */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <Phone size={16} /> Section 2 - Enquiry Contact
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Customer Contact</label>
                    <SearchableSelect
                      name="contactId"
                      value={formData.contactId !== undefined && formData.contactId !== null && formData.contactId !== "" ? Number(formData.contactId) : ""}
                      onChange={handleContactChange}
                      options={contactOptions}
                      placeholder={
                        !formData.customerId
                          ? "Select Customer first"
                          : isLoadingContacts
                            ? "Loading contacts..."
                            : filteredContacts.length === 0
                              ? "No contacts found"
                              : "Select Contact"
                      }
                      isDisabled={!formData.customerId || isLoadingContacts}
                      isLoading={isLoadingContacts}
                      isClearable={true}
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Contact Name</label>
                    <input type="text" name="contactName" value={formData.contactName || ""} onChange={handleInputChange} placeholder="Contact Person Name" className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Department</label>
                    <SearchableSelect
                      name="departmentName"
                      value={formData.departmentName || ""}
                      onChange={(val) => {
                        setFormData((prev) => ({ ...prev, departmentName: val ? String(val) : "" }));
                      }}
                      options={departmentOptions}
                      placeholder="Select or type department..."
                      isCreatable={true}
                      isClearable={true}
                      isSearchable={true}
                      className="text-sm font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Designation</label>
                    <SearchableSelect
                      name="designation"
                      value={formData.designation || ""}
                      onChange={(val) => {
                        setFormData((prev) => ({ ...prev, designation: val ? String(val) : "" }));
                      }}
                      options={designationOptions}
                      placeholder="Select or type designation..."
                      isCreatable={true}
                      isClearable={true}
                      isSearchable={true}
                      className="text-sm font-medium"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Mobile</label>
                    <input type="text" name="contactMobile" value={formData.contactMobile || ""} onChange={handleInputChange} placeholder="Contact Number / Mobile" className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Email</label>
                    <input type="email" name="contactEmail" value={formData.contactEmail || ""} onChange={handleInputChange} placeholder="Email ID" className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                </div>
              </div>

              {/* 03. Requirement Details */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <Building size={16} /> Section 3 - Requirement Details
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  {/* Row 1 – Two Columns */}
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Product Category <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      name="productCategoryId"
                      value={formData.productCategoryId || ""}
                      onChange={(val) => setSelectField("productCategoryId", val)}
                      options={toOptions(masters.categories)}
                      placeholder="Select Category"
                      isClearable={false}
                      className="text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Requirement Subject <span className="text-red-500">*</span></label>
                    <input type="text" required name="requirementSubject" value={formData.requirementSubject || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>

                  {/* Row 2 – Four Columns */}
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Required Quantity</label>
                    <input type="number" name="requiredQuantity" value={formData.requiredQuantity ?? ""} onChange={handleInputChange} onWheel={(e) => (e.target as HTMLElement).blur()} placeholder="0" className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">UOM</label>
                    <SearchableSelect
                      name="unitOfMeasureId"
                      value={formData.unitOfMeasureId || ""}
                      onChange={(val) => setSelectField("unitOfMeasureId", val)}
                      options={toOptions(masters.uoms)}
                      placeholder="Select UOM"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Delivery Timeline</label>
                    <input type="text" name="deliveryTimeline" value={formData.deliveryTimeline || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Place of Supply</label>
                    <SearchableSelect
                      name="placeOfSupplyId"
                      value={formData.placeOfSupplyId || ""}
                      onChange={(val) => setSelectField("placeOfSupplyId", val)}
                      options={toOptions(masters.places)}
                      placeholder="Select Place of Supply"
                      className="text-sm"
                    />
                  </div>

                  {/* Row 3 – Full Width */}
                  <div className="md:col-span-4">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Customer Requirement <span className="text-red-500">*</span></label>
                    <textarea required name="customerRequirement" rows={3} value={formData.customerRequirement || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>

                  {/* Row 4 – Full Width */}
                  <div className="md:col-span-4">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Technical Specification / Notes</label>
                    <textarea name="technicalSpecificationNotes" rows={3} value={formData.technicalSpecificationNotes || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                </div>
              </div>

              {/* 05. Commercial Details */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <IndianRupee size={16} /> Section 4 - Commercial Details
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Expected Order Value</label>
                    <input type="number" name="expectedOrderValue" value={formData.expectedOrderValue ?? ""} onChange={handleInputChange} onWheel={(e) => (e.target as HTMLElement).blur()} placeholder="0" className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Currency</label>
                    <SearchableSelect
                      name="currencyId"
                      value={formData.currencyId || ""}
                      onChange={(val) => setSelectField("currencyId", val)}
                      options={toOptions(masters.currencies)}
                      placeholder="Select Currency"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Customer Budget</label>
                    <input type="number" name="customerBudget" value={formData.customerBudget ?? ""} onChange={handleInputChange} onWheel={(e) => (e.target as HTMLElement).blur()} placeholder="0" className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Expected Closing Date</label>
                    <input type="date" name="expectedClosingDate" value={formData.expectedClosingDate || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Probability %</label>
                    <input
                      type="text"
                      name="probabilityPercentage"
                      value={formData.probabilityPercentage !== undefined && formData.probabilityPercentage !== null ? formData.probabilityPercentage : ""}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.%]/g, '');
                        const numVal = val === "" ? "" : Number(val);
                        setFormData((prev) => ({ ...prev, probabilityPercentage: numVal }));
                      }}
                      placeholder="e.g. 50%"
                      className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Payment Terms</label>
                    <SearchableSelect
                      name="paymentTermId"
                      value={formData.paymentTermId || ""}
                      onChange={(val) => setSelectField("paymentTermId", val)}
                      options={toOptions(masters.paymentTerms)}
                      placeholder="Select Payment Terms"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Customer Credit Limit</label>
                    <input type="number" name="customerCreditLimit" value={formData.customerCreditLimit ?? ""} onChange={handleInputChange} onWheel={(e) => (e.target as HTMLElement).blur()} placeholder="0" className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                  </div>
                  {/* <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Estimated Tax %</label>
                    <input type="number" name="estimatedTaxPercent" value={formData.estimatedTaxPercent || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div> */}
                </div>
              </div>

              {/* 06. Sales Assignment & Pipeline */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <Layers size={16} /> Section 5 - Sales Assignment & Pipeline
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Status <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      name="enquiryStatusId"
                      value={formData.enquiryStatusId || ""}
                      onChange={(val) => setSelectField("enquiryStatusId", val)}
                      options={toOptions(masters.statuses)}
                      placeholder="Select Status"
                      isClearable={false}
                      className="text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Stage <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      name="enquiryStageId"
                      value={formData.enquiryStageId || ""}
                      onChange={(val) => setSelectField("enquiryStageId", val)}
                      options={toOptions(masters.stages)}
                      placeholder="Select Stage"
                      isClearable={false}
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Priority <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      name="enquiryPriorityId"
                      value={formData.enquiryPriorityId || ""}
                      onChange={(val) => setSelectField("enquiryPriorityId", val)}
                      options={toOptions(masters.priorities)}
                      placeholder="Select Priority"
                      isClearable={false}
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Assigned Director</label>
                    <SearchableSelect
                      name="directorId"
                      value={formData.directorId || formData.salesManagerId || ""}
                      onChange={(val) => {
                        const dId = val ? Number(val) : "";
                        const d = directorsList.find((dir) => Number(dir.directorId) === dId);
                        const dirName = d?.directorName || "";
                        setFormData((prev) => ({
                          ...prev,
                          directorId: dId,
                          directorName: dirName,
                          salesManagerId: dId,
                          salesManagerName: dirName,
                        }));
                      }}
                      options={directorsList.map((d) => ({
                        value: d.directorId,
                        label: `${d.directorName}${d.directorCode ? ` (${d.directorCode})` : ""}`,
                      }))}
                      placeholder="Select Director"
                      className="text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Assigned Sales Executive</label>
                    <SearchableSelect
                      name="bdeUserId"
                      value={formData.bdeUserId || ""}
                      onChange={(val) => {
                        const bId = val ? Number(val) : "";
                        const bde = bdeUsersList.find((b) => Number(b.id) === bId);
                        setFormData((prev) => ({
                          ...prev,
                          bdeUserId: bId,
                          bdeUserName: bde ? bde.name : "",
                        }));
                      }}
                      options={bdeUsersList.map((b) => ({
                        value: b.id,
                        label: `${b.name}${b.code ? ` (${b.code})` : ""}`,
                      }))}
                      placeholder="Select Sales Executive"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Department</label>
                    <SearchableSelect
                      name="departmentId"
                      value={formData.departmentId || ""}
                      onChange={(val) => {
                        const deptId = val ? Number(val) : "";
                        const dept = masters.departments.find((d) => d.id === deptId);
                        setFormData((prev) => ({
                          ...prev,
                          departmentId: deptId,
                          departmentMasterName: dept ? dept.name : "",
                        }));
                      }}
                      options={toOptions(masters.departments)}
                      placeholder="Select Department"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Territory</label>
                    <SearchableSelect
                      name="salesTerritoryId"
                      value={formData.salesTerritoryId || ""}
                      onChange={(val) => setSelectField("salesTerritoryId", val)}
                      options={
                        areasList && areasList.length > 0
                          ? areasList.map((a) => ({
                              value: a.customerAreaId,
                              label: a.areaName,
                            }))
                          : toOptions(masters.territories)
                      }
                      placeholder="Select Territory"
                      className="text-sm"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-gray-400 mt-2 italic">Assigned Director and Assigned Sales Executive default from Customer Master and can be selected manually.</p>
              </div>

              {/* 07. Follow-up / Sales Activity */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <Calendar size={16} /> Section 6 - Follow-up / Sales Activity
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Next Follow-up Date</label>
                    <input type="date" name="nextFollowUpDate" value={formData.nextFollowUpDate || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Next Activity Type</label>
                    <SearchableSelect
                      name="activityTypeId"
                      value={formData.activityTypeId || ""}
                      onChange={(val) => setSelectField("activityTypeId", val)}
                      options={toOptions(masters.activities)}
                      placeholder="Select Next Activity Type"
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Reminder</label>
                    <input type="text" name="reminder" value={formData.reminder || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>

                  <div className="md:col-span-4">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Activity / Discussion Notes</label>
                    <textarea name="activityDiscussionNotes" rows={3} value={formData.activityDiscussionNotes || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                </div>
              </div>

              {/* 08. Outcome / Lost Reason */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <AlertTriangle size={16} /> Section 7 - Outcome / Lost Reason
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  <div className="md:col-span-4">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Lost Reason</label>
                    <div className="w-full md:w-1/4">
                      <SearchableSelect
                        name="lostReasonId"
                        value={formData.lostReasonId || ""}
                        onChange={(val) => setSelectField("lostReasonId", val)}
                        options={toOptions(masters.lostReasons)}
                        placeholder="Select Lost Reason"
                        className="text-sm"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-4">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Outcome / Internal Remarks</label>
                    <textarea name="outcomeInternalRemarks" rows={3} value={formData.outcomeInternalRemarks || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                    <p className="text-[10px] text-gray-400 mt-1 italic">Business rule: Lost Reason is mandatory when Status = Lost.</p>
                  </div>
                </div>
              </div>

              {/* 09. Documents & Terms */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
                <div className="border-b border-gray-200 pb-2.5">
                  <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900] flex items-center gap-2">
                    <Briefcase size={16} /> Section 8 - Documents & Terms
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-x-8 gap-y-6">
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Document Reference</label>
                    <input type="text" name="documentReference" value={formData.documentReference || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Document Name</label>
                    <input type="text" name="documentName" value={formData.documentName || ""} onChange={handleInputChange} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition bg-white text-sm" />
                  </div>
                  <div className="md:col-span-4">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block">Upload Enquiry Document</label>
                    <div className="flex items-center gap-3">
                      <input type="file" onChange={handleFileUpload} className="w-full border border-gray-300 rounded-lg px-4 py-2.5 bg-white text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
                      {isUploading && <Loader2 className="animate-spin text-blue-500" size={24} />}
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}
        </div>

        {/* Footer Actions - Matches Customer Form */}
        <div className="p-5 bg-gray-50 flex justify-end gap-3 border-t border-gray-200">
          <button type="button" onClick={onClose} disabled={isSubmitting} className={buttonStyles.cancel}>
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting || isLoading || isUploading} className={buttonStyles.save}>
            {isSubmitting ? <><Loader2 className="animate-spin inline mr-1" size={16} /> Saving...</> : "Create Enquiry"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddEnquiryModal;

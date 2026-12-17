import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Plus, User, Building2, Phone, Mail, Loader2, ChevronDown, Check, X } from "lucide-react";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";
import type { Contact } from "../../RSM/Pages/Master/Contact/Types/ContactTypes";
import {
  getContactsByCompanyId,
  getAllContacts,
} from "../../RSM/Pages/Master/Contact/Services/ContactService";
import { getCustomerById } from "../../RSM/Pages/Customer/Services/CustomerService";
import apiClient from "../../../API/apiClient";
import { API_ENDPOINTS } from "../../../API/apiConfig";
import AddQuotationContactModal from "./AddQuotationContactModal";
import { fetchEmployeeHierarchy } from "../utils/salesCoordinatorHelper";
import { getActiveQuotationStatuses } from "../services/quotationStatusService";

export interface EnquiryOption {
  enquiryId?: number;
  enquiryNumber: string;
  enquiryDate?: string;
  enquiryTypeName?: string;
  customerId?: number | null;
  companyName: string;
  productName: string;
  displayLabel: string;
  salesCoordinatorName?: string;
  salesCoordinatorPhone?: string;
}

interface QuotationInformationProps {
  quotationNumber?: string | null;
  customerId: number;
  contactId?: number | null;
  contactPerson?: string | null;
  enquiryId?: number | null;
  enquiryRef?: string | null;
  quotationDate?: string | null;
  revisionNumber: number;
  status?: string | null;
  customers: Customer[];
  onChange: (fields: {
    customerId?: number;
    contactId?: number | null;
    contactPerson?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
    enquiryId?: number | null;
    enquiryRef?: string;
    enquiryDate?: string | null;
    enquiryType?: string | null;
    salesCoordinatorName?: string | null;
    salesCoordinatorPhone?: string | null;
    quotationNumber?: string;
    quotationDate?: string;
    status?: string;
    revisionNumber?: number;
  }) => void;
  onRefreshCustomers?: () => Promise<void>;
  disabled?: boolean;
}

export const QuotationInformation: React.FC<QuotationInformationProps> = ({
  quotationNumber,
  customerId,
  contactId = null,
  contactPerson = null,
  enquiryId = null,
  enquiryRef = "",
  quotationDate,
  revisionNumber = 0,
  status = "Draft",
  customers,
  onChange,
  onRefreshCustomers,
  disabled = false,
}) => {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState<boolean>(false);
  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState<boolean>(false);
  const [selectedContactId, setSelectedContactId] = useState<number | null>(contactId);

  // Helper lookups for selected customer & contact
  const selectedCustomer = customers.find(
    (c) => Number(c.customerId || c.companyId) === Number(customerId)
  );

  const selectedCustomerName = selectedCustomer
    ? `${selectedCustomer.companyName || selectedCustomer.customerName || `Company #${customerId}`}${
        selectedCustomer.customerCode ? ` (${selectedCustomer.customerCode})` : ""
      }`
    : "";

  const selectedContact =
    selectedContactId !== null
      ? contacts.find((c) => Number(c.contactId) === Number(selectedContactId))
      : contactPerson
      ? contacts.find(
          (c) => (c.fullName || "").trim().toLowerCase() === contactPerson.trim().toLowerCase()
        )
      : undefined;

  const isSelectedContactPrimary = Boolean(
    (selectedContact as any)?.isPrimary ||
    (selectedContact as any)?.isDefault ||
    Number(selectedContact?.contactId) === 0 ||
    (selectedContact?.designation || "").trim().toLowerCase().includes("primary")
  );

  const selectedContactName = selectedContact
    ? `${selectedContact.fullName}${
        (selectedContact.designation || "").trim().toLowerCase().includes("primary")
          ? ` (${selectedContact.designation})`
          : isSelectedContactPrimary
          ? selectedContact.designation
            ? ` (${selectedContact.designation} - Primary Contact)`
            : " (Primary Contact)"
          : selectedContact.designation
          ? ` (${selectedContact.designation})`
          : ""
      }`
    : "";

  // 1. Company Name Searchable Combobox state
  const [companySearchTerm, setCompanySearchTerm] = useState<string>("");
  const [companyInput, setCompanyInput] = useState<string>(selectedCustomerName);
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState<boolean>(false);
  const companyDropdownRef = useRef<HTMLDivElement>(null);

  // 2. Contact Person Searchable Combobox state
  const [contactSearchTerm, setContactSearchTerm] = useState<string>("");
  const [contactInput, setContactInput] = useState<string>(selectedContactName);
  const [isContactDropdownOpen, setIsContactDropdownOpen] = useState<boolean>(false);
  const contactDropdownRef = useRef<HTMLDivElement>(null);

  // 3. Status Searchable Combobox state
  const [statusSearchTerm, setStatusSearchTerm] = useState<string>("");
  const [statusInput, setStatusInput] = useState<string>(status || "Draft");
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState<boolean>(false);
  const statusDropdownRef = useRef<HTMLDivElement>(null);

  // 4. Enquiry Reference Searchable Combobox state
  const [enquirySearch, setEnquirySearch] = useState<string>(enquiryRef || "");
  const [dropdownSearchTerm, setDropdownSearchTerm] = useState<string>("");
  const [isEnquiryDropdownOpen, setIsEnquiryDropdownOpen] = useState<boolean>(false);
  const [enquiriesList, setEnquiriesList] = useState<EnquiryOption[]>([]);
  const [isLoadingEnquiries, setIsLoadingEnquiries] = useState<boolean>(false);
  const enquiryDropdownRef = useRef<HTMLDivElement>(null);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Synchronize inputs when external props or selections change
  useEffect(() => {
    setCompanyInput(selectedCustomerName);
  }, [selectedCustomerName]);

  useEffect(() => {
    setContactInput(selectedContactName);
  }, [selectedContactName]);

  useEffect(() => {
    setStatusInput(status || "Draft");
  }, [status]);

  useEffect(() => {
    if (enquiryRef) {
      setEnquirySearch(enquiryRef);
    }
  }, [enquiryRef]);

  // When enquiriesList loads, resolve full label for initial enquiryId or enquiryRef
  useEffect(() => {
    if (enquiriesList.length > 0) {
      if (enquiryId) {
        const found = enquiriesList.find((e) => Number(e.enquiryId) === Number(enquiryId));
        if (found) {
          setEnquirySearch(found.displayLabel);
          return;
        }
      }
      if (enquiryRef) {
        const found = enquiriesList.find(
          (e) =>
            e.enquiryNumber === enquiryRef ||
            e.displayLabel === enquiryRef ||
            (e.enquiryId && `ENQ-${e.enquiryId}` === enquiryRef)
        );
        if (found) {
          setEnquirySearch(found.displayLabel);
        }
      }
    }
  }, [enquiriesList, enquiryId, enquiryRef]);

  // Fetch real Enquiries from database via API
  useEffect(() => {
    let isMounted = true;
    setIsLoadingEnquiries(true);

    const fetchDatabaseEnquiries = async () => {
      try {
        const endpoint =
          API_ENDPOINTS.Enquiry ||
          API_ENDPOINTS.Enquiries ||
          `${API_ENDPOINTS.BaseUrl}/Enquiry`;
        const [response, employees] = await Promise.all([
          apiClient.get<any>(endpoint),
          fetchEmployeeHierarchy(),
        ]);
        const data = response.data;
        const list: any[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.Data)
              ? data.Data
              : Array.isArray(data?.result)
                ? data.result
                : [];

        if (!isMounted) return;

        const options: EnquiryOption[] = list.map((eq: any) => {
          const eqId = eq.enquiryId ? Number(eq.enquiryId) : undefined;
          const eqNo =
            eq.enquiryNumber ||
            eq.enquiryNo ||
            (eqId ? `ENQ-${String(eqId).padStart(3, "0")}` : "");

          let compName = eq.customerName || eq.companyName || "";
          if (!compName && eq.customerId) {
            const foundCust = customers.find(
              (c) => Number(c.customerId || c.companyId) === Number(eq.customerId)
            );
            if (foundCust) {
              compName = foundCust.companyName || foundCust.customerName || "";
            }
          }
          if (!compName) {
            compName = eq.contactName ? `Client: ${eq.contactName}` : "Client";
          }

          const product =
            eq.requirementSubject ||
            eq.customerRequirement ||
            eq.productCategoryName ||
            eq.technicalSpecificationNotes ||
            "Industrial Requirement";

          const label = `${eqNo || (eqId ? `ENQ-${eqId}` : "ENQ")} - ${compName} - ${product}`;

          const eqDate = eq.enquiryDate || eq.date || "";
          const eqType = eq.enquiryTypeName || eq.enquiryType || "";
          const bdeId = eq.bdeUserId ? Number(eq.bdeUserId) : undefined;
          const rawScName = eq.bdeUserName || eq.salesCoordinatorName || eq.salesManagerName || "";
          const matchedEmp =
            (bdeId && employees.find((emp) => emp.id === bdeId)) ||
            (rawScName
              ? employees.find(
                  (emp) =>
                    emp.fullName.trim().toLowerCase() === rawScName.trim().toLowerCase()
                )
              : undefined);
          const scName = matchedEmp?.fullName || rawScName;
          const scPhone =
            matchedEmp?.mobileNumber || eq.bdeUserMobile || eq.salesManagerMobile || "";

          return {
            enquiryId: eqId,
            enquiryNumber: eqNo,
            enquiryDate: eqDate,
            enquiryTypeName: eqType,
            customerId: eq.customerId ? Number(eq.customerId) : null,
            companyName: compName,
            productName: product,
            displayLabel: label,
            salesCoordinatorName: scName,
            salesCoordinatorPhone: scPhone,
          };
        });

        setEnquiriesList(options);
      } catch (err) {
        console.error("Failed to fetch enquiries from database:", err);
        if (isMounted) setEnquiriesList([]);
      } finally {
        if (isMounted) setIsLoadingEnquiries(false);
      }
    };

    fetchDatabaseEnquiries();

    return () => {
      isMounted = false;
    };
  }, [customers]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        companyDropdownRef.current &&
        !companyDropdownRef.current.contains(target)
      ) {
        setIsCompanyDropdownOpen(false);
        setCompanySearchTerm("");
        setCompanyInput(selectedCustomerName);
      }
      if (
        contactDropdownRef.current &&
        !contactDropdownRef.current.contains(target)
      ) {
        setIsContactDropdownOpen(false);
        setContactSearchTerm("");
        setContactInput(selectedContactName);
      }
      if (
        statusDropdownRef.current &&
        !statusDropdownRef.current.contains(target)
      ) {
        setIsStatusDropdownOpen(false);
        setStatusSearchTerm("");
        setStatusInput(status || "Draft");
      }
      if (
        enquiryDropdownRef.current &&
        !enquiryDropdownRef.current.contains(target)
      ) {
        setIsEnquiryDropdownOpen(false);
        setDropdownSearchTerm("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [selectedCustomerName, selectedContactName, status]);

  const filteredCustomers = useMemo(() => {
    const term = companySearchTerm.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter((c) => {
      const name = (c.companyName || c.customerName || "").toLowerCase();
      const code = (c.customerCode || "").toLowerCase();
      const email = (c.emailAddress || c.email || "").toLowerCase();
      const phone = (c.mobile || c.phone || (c as any).mobileNo || (c as any).phoneNo || "").toLowerCase();
      const city = ((c as any).city || (c as any).cityName || "").toLowerCase();
      return (
        name.includes(term) ||
        code.includes(term) ||
        email.includes(term) ||
        phone.includes(term) ||
        city.includes(term)
      );
    });
  }, [customers, companySearchTerm]);

  const [statusOptions, setStatusOptions] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    getActiveQuotationStatuses()
      .then((list) => {
        if (cancelled) return;
        const names = list
          .map((s) => s.quotationStatusName.trim())
          .filter(Boolean);
        setStatusOptions(names);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredStatuses = useMemo(() => {
    const term = statusSearchTerm.trim().toLowerCase();
    if (!term) return statusOptions;
    return statusOptions.filter((s) => s.toLowerCase().includes(term));
  }, [statusOptions, statusSearchTerm]);

  const filteredContacts = useMemo(() => {
    const term = contactSearchTerm.trim().toLowerCase();
    if (!term) return contacts;
    return contacts.filter((c) => {
      const name = (c.fullName || "").toLowerCase();
      const desig = (c.designation || "").toLowerCase();
      const dept = (c.department || "").toLowerCase();
      const email = (c.emailAddress || c.altEmailAddress || "").toLowerCase();
      const phone = (c.mobileNo || c.altMobileNo || "").toLowerCase();
      return (
        name.includes(term) ||
        desig.includes(term) ||
        dept.includes(term) ||
        email.includes(term) ||
        phone.includes(term)
      );
    });
  }, [contacts, contactSearchTerm]);

  const filteredEnquiries = useMemo(() => {
    const term = dropdownSearchTerm.trim().toLowerCase();
    if (!term) return enquiriesList;
    return enquiriesList.filter((item) => {
      const matchLabel = item.displayLabel?.toLowerCase().includes(term);
      const matchNum = item.enquiryNumber?.toLowerCase().includes(term);
      const matchId = item.enquiryId ? String(item.enquiryId).includes(term) : false;
      const matchComp = item.companyName?.toLowerCase().includes(term);
      const matchProd = item.productName?.toLowerCase().includes(term);
      return matchLabel || matchNum || matchId || matchComp || matchProd;
    });
  }, [enquiriesList, dropdownSearchTerm]);

  const handleSelectEnquiry = (item: EnquiryOption) => {
    setEnquirySearch(item.displayLabel);
    setDropdownSearchTerm("");
    setIsEnquiryDropdownOpen(false);

    const eqId = item.enquiryId ? Number(item.enquiryId) : null;
    const eqNum =
      item.enquiryNumber ||
      (eqId ? `ENQ-${String(eqId).padStart(3, "0")}` : item.displayLabel);

    let matchedCustId: number | null = null;
    if (item.customerId && item.customerId > 0) {
      matchedCustId = item.customerId;
    } else if (item.companyName) {
      const matchedCustomer = customers.find((c) => {
        const cName = (c.companyName || c.customerName || "").toLowerCase();
        return (
          cName.includes(item.companyName.toLowerCase()) ||
          item.companyName.toLowerCase().includes(cName)
        );
      });
      if (matchedCustomer) {
        matchedCustId = Number(matchedCustomer.customerId || matchedCustomer.companyId);
      }
    }

    if (matchedCustId && (!customerId || customerId === 0)) {
      handleCompanyChange(matchedCustId);
      onChangeRef.current({
        enquiryId: eqId,
        enquiryRef: eqNum,
        customerId: matchedCustId,
        enquiryDate: item.enquiryDate || null,
        enquiryType: item.enquiryTypeName || null,
        salesCoordinatorName: item.salesCoordinatorName || null,
        salesCoordinatorPhone: item.salesCoordinatorPhone || null,
      });
    } else {
      onChangeRef.current({
        enquiryId: eqId,
        enquiryRef: eqNum,
        enquiryDate: item.enquiryDate || null,
        enquiryType: item.enquiryTypeName || null,
        salesCoordinatorName: item.salesCoordinatorName || null,
        salesCoordinatorPhone: item.salesCoordinatorPhone || null,
      });
    }
  };

  // Track sequence ID to discard outdated responses if the user switches customers rapidly
  const fetchSequenceRef = useRef<number>(0);

  // Fetch contacts whenever customerId (company) changes
  const fetchContactsForCompany = useCallback(
    async (
      compCompanyId: number,
      preferredContactId?: number | null,
      isCustomerChange: boolean = false
    ) => {
      const currentSeq = ++fetchSequenceRef.current;

      if (!compCompanyId || compCompanyId <= 0) {
        setContacts([]);
        setSelectedContactId(null);
        setContactInput("");
        setContactSearchTerm("");
        onChangeRef.current({
          contactId: null,
          contactPerson: null,
          contactPhone: null,
          contactEmail: null,
        });
        return;
      }

      setIsLoadingContacts(true);
      try {
        let currentCust = customers.find(
          (c) =>
            Number(c.customerId) === Number(compCompanyId) ||
            Number(c.companyId) === Number(compCompanyId)
        );

        // Fetch full customer details to get mobile, email, department, designation if not already loaded
        try {
          const fullCust = await getCustomerById(compCompanyId);
          if (fullCust) {
            currentCust = { ...currentCust, ...fullCust };
          }
        } catch {
          // ignore error and fallback to currentCust
        }

        // Discard stale responses if user switched customers while loading
        if (currentSeq !== fetchSequenceRef.current) {
          return;
        }

        // Extract company and contact person details from Customer Master
        const targetCompanyName = (
          currentCust?.companyName ||
          (currentCust as any)?.company ||
          ""
        ).trim();
        const targetCompanyNameLower = targetCompanyName.toLowerCase();

        // Check contact person name across all possible customer fields
        let contactPersonFromCust = (
          currentCust?.contactPerson ||
          (currentCust as any)?.contactName ||
          ""
        ).trim();

        // If contactPerson is not set directly, check customerName (which holds the contact individual's name in Customer Master)
        if (!contactPersonFromCust && currentCust?.customerName) {
          const cName = currentCust.customerName.trim();
          const cNameLower = cName.toLowerCase();
          if (
            cNameLower &&
            cNameLower !== targetCompanyNameLower &&
            !/\b(pvt|ltd|limited|inc|llc|corp|corporation|technologies|equipments)\b/i.test(cName)
          ) {
            contactPersonFromCust = cName;
          }
        }

        const hasValidCustPerson = Boolean(
          contactPersonFromCust &&
          contactPersonFromCust.toLowerCase() !== targetCompanyNameLower
        );

        const custMobile =
          currentCust?.mobile ||
          currentCust?.phone ||
          (currentCust as any)?.mobileNumber ||
          (currentCust as any)?.phoneNo ||
          currentCust?.alternateMobile ||
          "";
        const custEmail =
          currentCust?.email ||
          currentCust?.emailAddress ||
          currentCust?.alternateEmail ||
          "";
        const custDept =
          (currentCust as any)?.department ||
          (currentCust as any)?.departmentName ||
          "";
        const custDesig =
          (currentCust as any)?.designation ||
          (currentCust as any)?.designationName ||
          "";

        const validCompanyIds = new Set<number>();
        if (compCompanyId > 0) validCompanyIds.add(Number(compCompanyId));
        if (currentCust?.companyId && Number(currentCust.companyId) > 0) {
          validCompanyIds.add(Number(currentCust.companyId));
        }
        if (currentCust?.customerId && Number(currentCust.customerId) > 0) {
          validCompanyIds.add(Number(currentCust.customerId));
        }

        // Shared company resolution: include other customer records with the same company name
        if (targetCompanyNameLower) {
          customers.forEach((c) => {
            const cName = (c.companyName || (c as any).company || "").trim().toLowerCase();
            if (cName === targetCompanyNameLower) {
              if (c.companyId && Number(c.companyId) > 0) validCompanyIds.add(Number(c.companyId));
              if (c.customerId && Number(c.customerId) > 0) validCompanyIds.add(Number(c.customerId));
            }
          });
        }

        // 1. Fetch contacts via getContactsByCompanyId across all resolved company IDs
        let list: Contact[] = [];
        try {
          const idsToFetch = Array.from(validCompanyIds);
          const results = await Promise.all(
            idsToFetch.map((id) => getContactsByCompanyId(id).catch(() => [] as Contact[]))
          );
          list = results.flat();
        } catch {
          // fallback
        }

        // 2. Fallback to getAllContacts if list is empty
        if (!list || list.length === 0) {
          try {
            const all = await getAllContacts();
            list = all;
          } catch {
            // fallback
          }
        }

        // Discard stale responses if user switched customers
        if (currentSeq !== fetchSequenceRef.current) {
          return;
        }

        // 3. Strictly filter so only contacts associated with the selected customer/company are kept
        const filteredList = (list || []).filter((c: Contact) => {
          if (!c) return false;
          const cCompId = Number(c.companyId || (c as any).customerId || 0);
          if (cCompId > 0 && validCompanyIds.has(cCompId)) {
            return true;
          }
          if (targetCompanyNameLower && c.companyName) {
            const contactComp = c.companyName.trim().toLowerCase();
            if (contactComp === targetCompanyNameLower) {
              return true;
            }
          }
          if (
            hasValidCustPerson &&
            (c.fullName || "").trim().toLowerCase() === contactPersonFromCust.toLowerCase()
          ) {
            return true;
          }
          return false;
        });

        // Filter active contacts
        const activeContacts = filteredList.filter(
          (c: any) => c.isActive !== false && !c.isDeleted
        );

        // Combine primary contact from Customer Master with active contacts from Contact Master
        const uniqueContacts: Contact[] = [];
        const seenIds = new Set<number>();
        const seenNames = new Set<string>();

        for (const item of activeContacts) {
          const cid = Number(item.contactId);
          const nameKey = (item.fullName || "").trim().toLowerCase();
          if (cid > 0 && !seenIds.has(cid)) {
            seenIds.add(cid);
            if (nameKey) seenNames.add(nameKey);

            // If contact matches contactPersonFromCust, ensure isPrimary is set and enrich details
            const matchesCustPerson =
              hasValidCustPerson &&
              nameKey === contactPersonFromCust.toLowerCase();
            if (matchesCustPerson) {
              (item as any).isPrimary = true;
              if (custMobile) item.mobileNo = custMobile;
              if (custEmail) item.emailAddress = custEmail;
            } else {
              if (!item.mobileNo && custMobile) item.mobileNo = custMobile;
              if (!item.emailAddress && custEmail) item.emailAddress = custEmail;
            }
            uniqueContacts.push(item);
          }
        }

        // If customer master had a separate contact person not in activeContacts, add it
        if (
          hasValidCustPerson &&
          !seenNames.has(contactPersonFromCust.toLowerCase())
        ) {
          const primaryContactFromCust: Contact = {
            contactId: 0,
            companyId: compCompanyId,
            fullName: contactPersonFromCust,
            department: custDept || null,
            designation: custDesig || "Primary Contact",
            mobileNo: custMobile || null,
            emailAddress: custEmail || null,
            isPrimary: true,
          } as any;
          uniqueContacts.unshift(primaryContactFromCust);
        }

        setContacts(uniqueContacts);

        // 4. Auto-select contact person:
        let matched: Contact | undefined;

        if (!isCustomerChange) {
          // In Edit mode or initial load:
          if (
            preferredContactId !== undefined &&
            preferredContactId !== null &&
            Number(preferredContactId) > 0 &&
            uniqueContacts.some(
              (c) => Number(c.contactId) === Number(preferredContactId)
            )
          ) {
            matched = uniqueContacts.find(
              (c) => Number(c.contactId) === Number(preferredContactId)
            );
          } else if (
            contactPerson &&
            uniqueContacts.some(
              (c) =>
                (c.fullName || "").trim().toLowerCase() ===
                contactPerson.trim().toLowerCase()
            )
          ) {
            matched = uniqueContacts.find(
              (c) =>
                (c.fullName || "").trim().toLowerCase() ===
                contactPerson.trim().toLowerCase()
            );
          }
        }

        // Auto-select default/primary contact when not yet matched (or on company change):
        if (!matched && uniqueContacts.length > 0) {
          // Priority 1: Contact marked with isPrimary
          matched = uniqueContacts.find(
            (c: any) => c.isPrimary === true || c.isPrimary === 1 || c.isPrimary === "true"
          );

          // Priority 2: Contact marked with isDefault
          if (!matched) {
            matched = uniqueContacts.find(
              (c: any) => c.isDefault === true || c.isDefault === 1 || c.isDefault === "true"
            );
          }

          // Priority 3: Contact with designation containing "primary"
          if (!matched) {
            matched = uniqueContacts.find(
              (c: any) => (c.designation || "").trim().toLowerCase().includes("primary")
            );
          }

          // Priority 4: Contact with department containing "primary"
          if (!matched) {
            matched = uniqueContacts.find(
              (c: any) => (c.department || "").trim().toLowerCase().includes("primary")
            );
          }

          // Priority 5: Contact matching customer master's contact person
          if (!matched && hasValidCustPerson) {
            matched = uniqueContacts.find(
              (c: any) =>
                (c.fullName || "").trim().toLowerCase() === contactPersonFromCust.toLowerCase()
            );
          }

          // Priority 6: If exactly one contact exists for this company, it is the default
          if (!matched && uniqueContacts.length === 1) {
            matched = uniqueContacts[0];
          }
        }

        if (matched) {
          const selId = Number(matched.contactId);
          setSelectedContactId(selId);
          const isPrimary = Boolean(
            (matched as any).isPrimary ||
            (matched as any).isDefault ||
            selId === 0 ||
            (matched.designation || "").trim().toLowerCase().includes("primary")
          );
          const hasPrimaryInDesig = (matched.designation || "").trim().toLowerCase().includes("primary");
          const dispDesig = hasPrimaryInDesig
            ? matched.designation
            : isPrimary
            ? matched.designation
              ? `${matched.designation} (Primary Contact)`
              : "Primary Contact"
            : matched.designation || "";
          const dispName = `${matched.fullName}${dispDesig ? ` (${dispDesig})` : ""}`;
          setContactInput(dispName);
          setContactSearchTerm("");
          onChangeRef.current({
            contactId: selId > 0 ? selId : null,
            contactPerson: matched.fullName || null,
            contactPhone:
              matched.mobileNo || matched.altMobileNo || null,
            contactEmail:
              matched.emailAddress || matched.altEmailAddress || null,
          });
        } else {
          setSelectedContactId(null);
          setContactInput("");
          setContactSearchTerm("");
          onChangeRef.current({
            contactId: null,
            contactPerson: null,
            contactPhone: null,
            contactEmail: null,
          });
        }
      } catch (err) {
        if (currentSeq !== fetchSequenceRef.current) return;
        console.warn("Failed to load contacts for company:", err);
        setContacts([]);
        setSelectedContactId(null);
        setContactInput("");
        setContactSearchTerm("");
        onChangeRef.current({
          contactId: null,
          contactPerson: null,
          contactPhone: null,
          contactEmail: null,
        });
      } finally {
        if (currentSeq === fetchSequenceRef.current) {
          setIsLoadingContacts(false);
        }
      }
    },
    [customers, contactPerson]
  );

  const isFirstMountRef = useRef<boolean>(true);
  const prevCustomerIdRef = useRef<number>(customerId);
  const prevCustomersLengthRef = useRef<number>(customers.length);

  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      prevCustomersLengthRef.current = customers.length;
      if (customerId && customerId > 0) {
        fetchContactsForCompany(customerId, contactId, false);
      }
      return;
    }

    const customerChanged = prevCustomerIdRef.current !== customerId;
    const customersJustLoaded = prevCustomersLengthRef.current === 0 && customers.length > 0;
    prevCustomerIdRef.current = customerId;
    prevCustomersLengthRef.current = customers.length;

    if (customerChanged) {
      setSelectedContactId(null);
      setContacts([]);
      setContactInput("");
      setContactSearchTerm("");
      fetchContactsForCompany(customerId, null, true);
    } else if (customersJustLoaded && customerId && customerId > 0 && contacts.length === 0) {
      fetchContactsForCompany(customerId, contactId, false);
    }
  }, [customerId, contactId, customers.length, contacts.length, fetchContactsForCompany]);

  // Keep local state in sync if contactId prop changes externally (e.g. edit mode async load)
  useEffect(() => {
    if (contactId !== undefined && contactId !== null && contactId !== selectedContactId) {
      setSelectedContactId(contactId);
      if (contacts.length > 0) {
        const found = contacts.find((c) => Number(c.contactId) === Number(contactId));
        if (found) {
          onChangeRef.current({
            contactId,
            contactPerson: found.fullName,
            contactPhone: found.mobileNo || found.altMobileNo || null,
            contactEmail: found.emailAddress || found.altEmailAddress || null,
          });
        }
      }
    }
  }, [contactId, selectedContactId, contacts]);

  // Listen for contacts updated/created in Master or other views
  useEffect(() => {
    const handleContactsMasterUpdated = () => {
      if (customerId && customerId > 0) {
        fetchContactsForCompany(customerId, selectedContactId, false);
      }
    };

    window.addEventListener("contacts-updated", handleContactsMasterUpdated);
    window.addEventListener("contact-created", handleContactsMasterUpdated);

    return () => {
      window.removeEventListener("contacts-updated", handleContactsMasterUpdated);
      window.removeEventListener("contact-created", handleContactsMasterUpdated);
    };
  }, [customerId, selectedContactId, fetchContactsForCompany]);

  const handleCompanyChange = (newCompanyId: number) => {
    prevCustomerIdRef.current = newCompanyId;
    setSelectedContactId(null);
    setContacts([]);
    setContactInput("");
    setContactSearchTerm("");
    onChangeRef.current({
      customerId: newCompanyId,
      contactId: null,
      contactPerson: null,
      contactPhone: null,
      contactEmail: null,
    });
    fetchContactsForCompany(newCompanyId, null, true);
  };

  const handleContactChange = (newContactId: number) => {
    setSelectedContactId(newContactId);
    const matched = contacts.find(
      (c) => Number(c.contactId) === Number(newContactId)
    );
    const isPrimary = Boolean(
      (matched as any)?.isPrimary ||
      (matched as any)?.isDefault ||
      newContactId === 0 ||
      (matched?.designation || "").trim().toLowerCase().includes("primary")
    );
    const hasPrimaryInDesig = (matched?.designation || "").trim().toLowerCase().includes("primary");
    const dispDesig = hasPrimaryInDesig
      ? matched?.designation
      : isPrimary
      ? matched?.designation
        ? `${matched.designation} (Primary Contact)`
        : "Primary Contact"
      : matched?.designation || "";
    const dispName = matched
      ? `${matched.fullName}${dispDesig ? ` (${dispDesig})` : ""}`
      : "";
    setContactInput(dispName);
    setContactSearchTerm("");
    onChangeRef.current({
      contactId: newContactId > 0 ? newContactId : null,
      contactPerson: matched?.fullName || null,
      contactPhone: matched?.mobileNo || matched?.altMobileNo || null,
      contactEmail: matched?.emailAddress || matched?.altEmailAddress || null,
    });
  };

  const handleClearContact = () => {
    setSelectedContactId(null);
    setContactInput("");
    setContactSearchTerm("");
    onChangeRef.current({
      contactId: null,
      contactPerson: null,
      contactPhone: null,
      contactEmail: null,
    });
  };

  const handleContactCreated = async (createdPayload: any) => {
    const created: Contact =
      createdPayload?.data ||
      createdPayload?.Data ||
      createdPayload?.result ||
      createdPayload?.Result ||
      createdPayload ||
      {};

    const newCompanyId = Number(created.companyId || customerId);
    const newContactId = Number(created.contactId);
    const newFullName = created.fullName || "";

    if (!newContactId) {
      console.warn("Contact was created without a valid contactId:", createdPayload);
      return;
    }

    const fullContactObj: Contact = {
      ...created,
      contactId: newContactId,
      companyId: newCompanyId,
      fullName: newFullName,
    };

    // 1. If contact created for a different company, switch company selection
    if (newCompanyId && newCompanyId !== Number(customerId)) {
      prevCustomerIdRef.current = newCompanyId;
      onChangeRef.current({ customerId: newCompanyId });
    }

    // 2. Refresh customers master if requested
    try {
      if (onRefreshCustomers) {
        await onRefreshCustomers();
      }
    } catch {
      // ignore
    }

    // 3. Fetch contacts for this company and select the newly created contact
    await fetchContactsForCompany(newCompanyId, newContactId, false);

    // 4. Dispatch update events so ContactPersonMaster displays the new record alongside existing records
    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(new CustomEvent("contact-created", { detail: fullContactObj }));
        window.dispatchEvent(new Event("contacts-updated"));
        localStorage.setItem("contacts_updated_at", Date.now().toString());
      } catch {
        // ignore
      }
    }
  };

  // Format date string for HTML date input: YYYY-MM-DD
  const formattedDate = quotationDate
    ? quotationDate.substring(0, 10)
    : new Date().toISOString().substring(0, 10);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Quotation Number */}
        <div>
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
            Quotation Number
          </label>
          <input
            type="text"
            readOnly
            value={quotationNumber || "Auto-generated upon save"}
            className="w-full rounded-lg border border-gray-200 bg-gray-100 px-3.5 py-2.5 text-sm font-semibold text-gray-700 cursor-not-allowed select-none"
          />
        </div>

        {/* 1. Company Name - Searchable Combobox */}
        <div ref={companyDropdownRef} className="relative">
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
            Company Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Select Company..."
              value={companyInput}
              onChange={(e) => {
                const val = e.target.value;
                setCompanyInput(val);
                setCompanySearchTerm(val);
                setIsCompanyDropdownOpen(true);
                if (!val) {
                  handleCompanyChange(0);
                }
              }}
              onClick={() => !disabled && setIsCompanyDropdownOpen(true)}
              onFocus={() => !disabled && setIsCompanyDropdownOpen(true)}
              disabled={disabled}
              className="w-full rounded-lg border border-gray-300 bg-white pl-3.5 pr-14 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 cursor-text truncate"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {(companyInput || customerId) && !disabled ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCompanyChange(0);
                    setCompanyInput("");
                    setCompanySearchTerm("");
                  }}
                  className="p-1 text-gray-400 hover:text-gray-600 rounded transition cursor-pointer"
                  title="Clear company selection"
                >
                  <X size={14} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!disabled) setIsCompanyDropdownOpen((prev) => !prev);
                }}
                disabled={disabled}
                className="p-1 text-gray-500 hover:text-gray-800 rounded transition cursor-pointer"
                title="Toggle company options"
              >
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${
                    isCompanyDropdownOpen ? "rotate-180 text-[#FF7900]" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Searchable Dropdown Menu */}
          {isCompanyDropdownOpen && !disabled && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-gray-100 max-h-72 flex flex-col">
              <div className="p-2 bg-orange-50/60 border-b border-orange-100 text-[10px] font-bold uppercase tracking-wider text-gray-600 flex items-center justify-between shrink-0">
                <span>Select Company ({filteredCustomers.length})</span>
                <span className="text-[9px] font-normal text-gray-400">Company · Code</span>
              </div>

              <div className="overflow-y-auto max-h-56 divide-y divide-gray-100 flex-1">
                {filteredCustomers.length === 0 ? (
                  <div className="p-4 text-center">
                    <p className="text-xs text-gray-500 font-medium">
                      {companySearchTerm
                        ? `No matching companies found for "${companySearchTerm}"`
                        : "No companies available"}
                    </p>
                  </div>
                ) : (
                  filteredCustomers.map((c) => {
                    const cId = Number(c.customerId || c.companyId || 0);
                    const cName = c.companyName || c.customerName || `Company #${cId}`;
                    const isSelected = Number(customerId) === cId;
                    return (
                      <button
                        key={cId}
                        type="button"
                        onClick={() => {
                          handleCompanyChange(cId);
                          const dispName = `${cName}${c.customerCode ? ` (${c.customerCode})` : ""}`;
                          setCompanyInput(dispName);
                          setCompanySearchTerm("");
                          setIsCompanyDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 transition flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? "bg-orange-50 text-[#00234a] font-semibold"
                            : "hover:bg-slate-50 text-gray-800"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#00234a] truncate">
                            {cName}
                          </div>
                          {c.customerCode && (
                            <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5 truncate">
                              <span className="font-medium text-gray-600">Code: {c.customerCode}</span>
                              {(c as any).city && <span>• {(c as any).city}</span>}
                            </div>
                          )}
                        </div>
                        {isSelected && (
                          <Check size={16} className="text-[#FF7900] shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2 & 3. Customer Name / Contact Person Dependent Searchable Combobox */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider whitespace-nowrap shrink-0">
              Contact Person <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => setIsAddContactModalOpen(true)}
              disabled={disabled}
              className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#FF7900] hover:text-[#e06800] whitespace-nowrap shrink-0 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Add New Customer / Contact Person"
            >
              <Plus size={12} className="shrink-0" />
              <span>Add New</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <div ref={contactDropdownRef} className="relative flex-1 min-w-0">
              <input
                type="text"
                placeholder={
                  !customerId
                    ? "Select Company first..."
                    : isLoadingContacts && contacts.length === 0
                      ? "Loading contacts..."
                      : contacts.length === 0
                        ? "No contacts found — click + Add"
                        : "Select Contact Person..."
                }
                value={contactInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setContactInput(val);
                  setContactSearchTerm(val);
                  setIsContactDropdownOpen(true);
                  if (!val) {
                    handleClearContact();
                  }
                }}
                onClick={() => {
                  if (!disabled && customerId && contacts.length > 0) {
                    setIsContactDropdownOpen(true);
                  }
                }}
                onFocus={() => {
                  if (!disabled && customerId && contacts.length > 0) {
                    setIsContactDropdownOpen(true);
                  }
                }}
                disabled={disabled || !customerId || (isLoadingContacts && contacts.length === 0) || contacts.length === 0}
                className="w-full rounded-lg border border-gray-300 bg-white pl-3.5 pr-14 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 disabled:bg-gray-100 disabled:cursor-not-allowed cursor-text truncate"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {isLoadingContacts && (
                  <div className="p-1 pointer-events-none">
                    <Loader2 size={16} className="animate-spin text-[#FF7900]" />
                  </div>
                )}
                {(contactInput || selectedContactId !== null) && !disabled && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClearContact();
                    }}
                    className="p-1 text-gray-400 hover:text-gray-600 rounded transition cursor-pointer"
                    title="Clear contact person"
                  >
                    <X size={14} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!disabled && customerId && contacts.length > 0) {
                      setIsContactDropdownOpen((prev) => !prev);
                    }
                  }}
                  disabled={disabled || !customerId || contacts.length === 0}
                  className="p-1 text-gray-500 hover:text-gray-800 rounded transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Toggle contact options"
                >
                  <ChevronDown
                    size={16}
                    className={`transition-transform duration-200 ${
                      isContactDropdownOpen ? "rotate-180 text-[#FF7900]" : ""
                    }`}
                  />
                </button>
              </div>

              {/* Dropdown Menu */}
              {isContactDropdownOpen && !disabled && customerId && contacts.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-gray-100 max-h-72 flex flex-col">
                  <div className="p-2 bg-orange-50/60 border-b border-orange-100 text-[10px] font-bold uppercase tracking-wider text-gray-600 flex items-center justify-between shrink-0">
                    <span>Select Contact Person ({filteredContacts.length})</span>
                    <span className="text-[9px] font-normal text-gray-400">Name · Designation · Mobile</span>
                  </div>

                  <div className="overflow-y-auto max-h-56 divide-y divide-gray-100 flex-1">
                    {filteredContacts.length === 0 ? (
                      <div className="p-4 text-center">
                        <p className="text-xs text-gray-500 font-medium">
                          {contactSearchTerm
                            ? `No matching contacts found for "${contactSearchTerm}"`
                            : "No contacts found"}
                        </p>
                      </div>
                    ) : (
                      filteredContacts.map((c) => {
                        const cId = Number(c.contactId);
                        const isSelected = selectedContactId !== null && Number(selectedContactId) === cId;
                        const isPrimary = Boolean(
                          (c as any).isPrimary ||
                          (c as any).isDefault ||
                          cId === 0 ||
                          (c.designation || "").trim().toLowerCase().includes("primary")
                        );
                        const hasPrimaryInDesig = (c.designation || "").trim().toLowerCase().includes("primary");
                        const dispDesig = hasPrimaryInDesig
                          ? c.designation
                          : isPrimary
                          ? c.designation
                            ? `${c.designation} (Primary Contact)`
                            : "Primary Contact"
                          : c.designation || "";
                        const dispName = `${c.fullName}${dispDesig ? ` (${dispDesig})` : ""}`;
                        return (
                          <button
                            key={cId}
                            type="button"
                            onClick={() => {
                              handleContactChange(cId);
                              setContactInput(dispName);
                              setContactSearchTerm("");
                              setIsContactDropdownOpen(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 transition flex items-start justify-between gap-3 cursor-pointer ${
                              isSelected
                                ? "bg-orange-50 text-[#00234a] font-semibold"
                                : "hover:bg-slate-50 text-gray-800"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-[#00234a] truncate flex items-center gap-2">
                                <span>{c.fullName}</span>
                                {isPrimary && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    Primary Contact
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5 truncate">
                                {c.designation && <span className="font-medium text-gray-700">{c.designation}</span>}
                                {c.department && <span>({c.department})</span>}
                                {(c.designation || c.department) && (c.mobileNo || c.emailAddress) && <span>•</span>}
                                {c.mobileNo && <span>{c.mobileNo}</span>}
                                {c.mobileNo && c.emailAddress && <span>•</span>}
                                {c.emailAddress && <span className="truncate">{c.emailAddress}</span>}
                              </div>
                            </div>
                            {isSelected && (
                              <Check size={16} className="text-[#FF7900] shrink-0 mt-0.5" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsAddContactModalOpen(true)}
              disabled={disabled}
              className="p-2.5 bg-[#00234a] hover:bg-[#FF7900] text-white rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0 cursor-pointer shadow-xs"
              title="Add New Customer / Contact Person"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        {/* Enquiry Reference - Searchable Combobox */}
        <div ref={enquiryDropdownRef} className="relative">
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
            Enquiry Reference
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Search or select enquiry (e.g. ENQ-2026-739)..."
              value={enquirySearch}
              onChange={(e) => {
                const val = e.target.value;
                setEnquirySearch(val);
                setDropdownSearchTerm(val);
                const matched = enquiriesList.find(
                  (item) =>
                    item.displayLabel.toLowerCase() === val.toLowerCase() ||
                    item.enquiryNumber?.toLowerCase() === val.toLowerCase()
                );
                onChangeRef.current({
                  enquiryId: matched?.enquiryId ? Number(matched.enquiryId) : null,
                  enquiryRef: matched ? matched.enquiryNumber : val,
                });
                setIsEnquiryDropdownOpen(true);
              }}
              onFocus={() => setIsEnquiryDropdownOpen(true)}
              onClick={() => !disabled && setIsEnquiryDropdownOpen(true)}
              disabled={disabled}
              className="w-full rounded-lg border border-gray-300 bg-white pl-3.5 pr-14 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 cursor-text truncate"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {enquirySearch && !disabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEnquirySearch("");
                    setDropdownSearchTerm("");
                    onChangeRef.current({ enquiryId: null, enquiryRef: "" });
                  }}
                  className="p-1 text-gray-400 hover:text-gray-600 rounded transition cursor-pointer"
                  title="Clear enquiry reference"
                >
                  <X size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEnquiryDropdownOpen((prev) => !prev);
                }}
                disabled={disabled}
                className="p-1 text-gray-500 hover:text-gray-800 rounded transition cursor-pointer"
                title="Toggle enquiry options"
              >
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${
                    isEnquiryDropdownOpen ? "rotate-180 text-[#FF7900]" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Dropdown Menu */}
          {isEnquiryDropdownOpen && !disabled && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-gray-100 max-h-72 flex flex-col">
              <div className="p-2 bg-orange-50/60 border-b border-orange-100 text-[10px] font-bold uppercase tracking-wider text-gray-600 flex items-center justify-between shrink-0">
                <span>Select Existing Enquiry ({filteredEnquiries.length})</span>
                <span className="text-[9px] font-normal text-gray-400">Enquiry No · Company · Product</span>
              </div>

              <div className="overflow-y-auto max-h-56 divide-y divide-gray-100 flex-1">
                {isLoadingEnquiries ? (
                  <div className="p-5 text-center flex items-center justify-center gap-2 text-xs text-gray-500">
                    <Loader2 size={16} className="animate-spin text-[#FF7900]" />
                    <span>Loading enquiries from database...</span>
                  </div>
                ) : filteredEnquiries.length === 0 ? (
                  <div className="p-4 text-center">
                    <p className="text-xs text-gray-500 font-medium">
                      {dropdownSearchTerm
                        ? `No matching enquiries found for "${dropdownSearchTerm}"`
                        : "No enquiries found in database"}
                    </p>
                    {dropdownSearchTerm && (
                      <button
                        type="button"
                        onClick={() => {
                          setEnquirySearch(dropdownSearchTerm);
                          onChangeRef.current({ enquiryRef: dropdownSearchTerm, enquiryId: null });
                          setIsEnquiryDropdownOpen(false);
                          setDropdownSearchTerm("");
                        }}
                        className="mt-2 text-xs font-semibold text-[#FF7900] hover:text-[#e06800] underline cursor-pointer"
                      >
                        Use "{dropdownSearchTerm}" as custom reference
                      </button>
                    )}
                  </div>
                ) : (
                  filteredEnquiries.map((eq) => {
                    const isSelected =
                      enquiryRef === eq.displayLabel ||
                      enquiryRef === eq.enquiryNumber;
                    return (
                      <button
                        key={eq.enquiryNumber || String(eq.enquiryId)}
                        type="button"
                        onClick={() => handleSelectEnquiry(eq)}
                        className={`w-full text-left px-3.5 py-2.5 transition flex items-start justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? "bg-orange-50 text-[#00234a] font-semibold"
                            : "hover:bg-slate-50 text-gray-800"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#00234a] truncate">
                            {eq.displayLabel}
                          </div>
                          <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5 truncate">
                            <span className="font-semibold text-gray-700">{eq.companyName}</span>
                            <span>•</span>
                            <span className="text-gray-600 truncate">{eq.productName}</span>
                          </div>
                        </div>
                        {isSelected && (
                          <Check size={16} className="text-[#FF7900] shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Quotation Date */}
        <div>
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
            Quotation Date
          </label>
          <input
            type="date"
            value={formattedDate}
            onChange={(e) =>
              onChangeRef.current({
                quotationDate: new Date(e.target.value).toISOString(),
              })
            }
            disabled={disabled}
            className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20"
          />
        </div>

        {/* Revision Number */}
        <div>
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
            Revision
          </label>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 bg-orange-50 text-[#FF7900] rounded-lg border border-[#FF7900]/20 text-xs font-semibold">
              R{revisionNumber}
            </span>
            <span className="text-sm text-gray-500">
              {revisionNumber === 0
                ? "Initial Proposal"
                : `Revision #${revisionNumber}`}
            </span>
          </div>
        </div>

        {/* Quotation Status - Searchable Dropdown */}
        <div ref={statusDropdownRef} className="relative">
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
            Status
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Select Status..."
              value={statusInput}
              onChange={(e) => {
                const val = e.target.value;
                setStatusInput(val);
                setStatusSearchTerm(val);
                setIsStatusDropdownOpen(true);
              }}
              onClick={() => !disabled && setIsStatusDropdownOpen(true)}
              onFocus={() => !disabled && setIsStatusDropdownOpen(true)}
              disabled={disabled}
              className="w-full rounded-lg border border-gray-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 cursor-text truncate font-medium"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!disabled) setIsStatusDropdownOpen((prev) => !prev);
                }}
                disabled={disabled}
                className="p-1 text-gray-500 hover:text-gray-800 rounded transition cursor-pointer"
                title="Toggle status options"
              >
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${
                    isStatusDropdownOpen ? "rotate-180 text-[#FF7900]" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Dropdown Menu */}
          {isStatusDropdownOpen && !disabled && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-gray-100 max-h-72 flex flex-col">
              <div className="p-2 bg-orange-50/60 border-b border-orange-100 text-[10px] font-bold uppercase tracking-wider text-gray-600 flex items-center justify-between shrink-0">
                <span>Select Status ({filteredStatuses.length})</span>
                <span className="text-[9px] font-normal text-gray-400">Status Option</span>
              </div>

              <div className="overflow-y-auto max-h-56 divide-y divide-gray-100 flex-1">
                {filteredStatuses.length === 0 ? (
                  <div className="p-4 text-center">
                    <p className="text-xs text-gray-500 font-medium">
                      No matching status found for "{statusSearchTerm}"
                    </p>
                  </div>
                ) : (
                  filteredStatuses.map((st) => {
                    const isSelected = (status || "Draft") === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          onChangeRef.current({ status: st });
                          setStatusInput(st);
                          setStatusSearchTerm("");
                          setIsStatusDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 transition flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? "bg-orange-50 text-[#00234a] font-semibold"
                            : "hover:bg-slate-50 text-gray-800"
                        }`}
                      >
                        <span className="text-sm font-medium">{st}</span>
                        {isSelected && (
                          <Check size={16} className="text-[#FF7900] shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selected Customer & Contact Details Preview Banner matching Customer Master */}
      {(selectedCustomer || selectedContact) && (
        <div className="p-3.5 bg-orange-50/30 border border-orange-100 rounded-xl flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <div className="flex flex-wrap items-center gap-y-1">
            <span className="font-bold text-slate-800 mr-2 flex items-center gap-1">
              <User size={13} className="text-[#FF7900]" />
              <span>Contact Person:</span>
            </span>
            <span className="font-semibold text-gray-900">
              {selectedContact?.fullName ||
                (selectedContactId !== null ? "N/A" : "Select Contact Person")}
            </span>

            {selectedContact && (
              <span className="ml-2 text-slate-600">
                {(selectedContact.designation || "").trim().toLowerCase().includes("primary")
                  ? `(${selectedContact.designation})`
                  : isSelectedContactPrimary
                  ? selectedContact.designation
                    ? `(${selectedContact.designation} - Primary Contact)`
                    : "(Primary Contact)"
                  : (selectedContact.designation || selectedContact.department)
                  ? `(${selectedContact.designation || ""}${
                      selectedContact.designation && selectedContact.department
                        ? " - "
                        : ""
                    }${selectedContact.department || ""})`
                  : ""}
              </span>
            )}

            {selectedContact?.emailAddress && (
              <span className="ml-3 text-slate-500 flex items-center gap-1">
                <Mail size={12} className="text-gray-400" />
                <span>{selectedContact.emailAddress}</span>
              </span>
            )}

            {selectedContact?.mobileNo && (
              <span className="ml-3 text-slate-500 flex items-center gap-1">
                <Phone size={12} className="text-gray-400" />
                <span>{selectedContact.mobileNo}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {selectedCustomer && (
              <div className="flex items-center gap-1 font-medium text-slate-700">
                <Building2 size={13} className="text-gray-400" />
                <span>
                  {selectedCustomer.companyName ||
                    selectedCustomer.customerName}
                </span>
              </div>
            )}
            {selectedCustomer?.gstin && (
              <span>
                <span className="font-bold text-slate-700">GSTIN:</span>{" "}
                {selectedCustomer.gstin}
              </span>
            )}
            {((selectedCustomer as any)?.city ||
              (selectedCustomer as any)?.cityName) && (
                <span>
                  <span className="font-bold text-slate-700">Location:</span>{" "}
                  {(selectedCustomer as any).city ||
                    (selectedCustomer as any).cityName}
                </span>
              )}
          </div>
        </div>
      )}

      {/* Add New Contact Person Modal - Dark Theme matching Screenshot 3 */}
      <AddQuotationContactModal
        isOpen={isAddContactModalOpen}
        onClose={() => setIsAddContactModalOpen(false)}
        onSuccess={handleContactCreated}
        companies={customers}
        selectedCompanyId={customerId}
      />
    </div>
  );
};

export default QuotationInformation;

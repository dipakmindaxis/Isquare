import { SearchableSelect } from "../../../../../Components/Common/SearchableSelect";
import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Loader2,
  Building,
  Clock,
  Paperclip,
  Trash2,
  UserPlus,
  Mail,
  Phone,
  Bell,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ActivityAttachment,
  ActivityStatus,
  ActivityType,
  CustomerOption,
  EmployeeOption,
  SalesActivity,
  SalesActivityUpdatePayload,
  RelatedRecordOption,
} from "../Types/SalesActivityTypes";
import {
  updateSalesActivity,
  getCustomerOptions,
  getEmployeeOptions,
  getActivityOutcomes,
  getFollowUpIntervals,
  getDocumentTypes,
  getAllActivityTypes,
  getAllCustomerStatuses,
  getContactsForCustomer,
  getUserRoleCategory,
  getRoleBasedAssignees,
  getAssigneeTeams,
  getPrioritiesWithFallback,
  getRelatedRecordOptions,
  type Contact,
  type AssigneeOption,
  type PriorityOptionItem,
} from "../Services/SalesActivityService";
import type {
  ActivityOutcomeItem,
  FollowUpIntervalItem,
  DocumentTypeItem,
  MasterActivityType,
  CustomerStatus,
} from "../Services/SalesActivityService";
import { uploadSalesAttachment } from "../../Master/SalesAttachments/Services/SalesAttachmentService";
import { updateActivityType } from "../../Master/ActivityType/Services/ActivityTypeService";
import { buttonStyles } from "../../../../../Components/Common/buttonStyles";
import { createReminder } from "../../Master/Reminder/Services/ReminderService";
import { createFollowUp } from "../../Master/FollowUp/Services/FollowUpService";
import { AddActivityContactModal } from "./AddActivityContactModal";
import { useAuth } from "../../../../../hooks/useAuth";
import { getCustomerById } from "../../Customer/Services/CustomerService";

interface CompanySalesRep {
  id: string;
  name: string;
  role: string;
  rawName: string;
}

interface EditSalesActivityModalProps {
  isOpen: boolean;
  activity: SalesActivity | null;
  onClose: () => void;
  onSuccess: () => void;
  isModal?: boolean;
}

export const EditSalesActivityModal: React.FC<EditSalesActivityModalProps> = ({
  isOpen,
  activity,
  onClose,
  onSuccess,
  isModal = false,
}) => {
  const { user } = useAuth();
  const userRoleCategory = getUserRoleCategory(user?.role);

  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const cleanName = (val?: string | null) => {
    if (!val) return "";
    return val.replace(/\s*\((Director|BDE|Sales Rep|Sales Representative|Coordinator|Sales Coordinator)\)/gi, "").trim();
  };

  // Dropdown Master Data
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [roleAssignees, setRoleAssignees] = useState<AssigneeOption[]>([]);
  const [companySalesReps, setCompanySalesReps] = useState<CompanySalesRep[]>([]);
  const [, setTeams] = useState<AssigneeOption[]>([]);
  const [priorityOptions, setPriorityOptions] = useState<PriorityOptionItem[]>([]);
  const [, setOutcomes] = useState<ActivityOutcomeItem[]>([]);
  const [, setIntervals] = useState<FollowUpIntervalItem[]>([]);
  const [docTypes, setDocTypes] = useState<DocumentTypeItem[]>([]);
  const [masterActivityTypes, setMasterActivityTypes] = useState<MasterActivityType[]>([]);
  const [customerStatuses, setCustomerStatuses] = useState<CustomerStatus[]>([]);
  const [statusDescription, setStatusDescription] = useState<string>("");

  // Tab 0: Activity Details
  const [customerId, setCustomerId] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [companyContacts, setCompanyContacts] = useState<Contact[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState<boolean>(false);
  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState<boolean>(false);
  const [contactPerson, setContactPerson] = useState<string>("");
  const [contactPhone, setContactPhone] = useState<string>("");
  const [contactEmail, setContactEmail] = useState<string>("");
  const [assignedEmployeeId, setAssignedEmployeeId] = useState<string>("");
  const [assignedEmployeeName, setAssignedEmployeeName] = useState<string>("");
  const [assignedType, setAssignedType] = useState<"Employee" | "Team">("Employee");
  const [assignedTeamId, setAssignedTeamId] = useState<string>("");
  const [assignedTeamName, setAssignedTeamName] = useState<string>("");
  const [activityType, setActivityType] = useState<ActivityType | "">("");
  const [activityDate, setActivityDate] = useState<string>("");
  const [activityTime, setActivityTime] = useState<string>("");
  const [status, setStatus] = useState<ActivityStatus | "">("");
  const [subType, setSubType] = useState<string>("");
  const [outcome, setOutcome] = useState<string>("");
  const [location, setLocation] = useState<string>("");

  // Tab 1: Discussion & Notes
  const [subject, setSubject] = useState<string>("");
  const [discussionNotes, setDiscussionNotes] = useState<string>("");

  // Tab 2: Sales Attachments (Beside Discussion & Notes)
  const [documentType, setDocumentType] = useState<string>("");
  const [enquiryRef, setEnquiryRef] = useState<string>("");
  const [relatedOptions, setRelatedOptions] = useState<RelatedRecordOption[]>([]);
  const [attachmentRemarks, setAttachmentRemarks] = useState<string>("");
  const [attachments, setAttachments] = useState<ActivityAttachment[]>([]);

  // Tab 3: Follow-Up & Reminders
  const [nextActionDate, setNextActionDate] = useState<string>("");
  const [priority, setPriority] = useState<"Urgent" | "High" | "Medium" | "Low" | string>("Medium");
  const [nextActionDetails, setNextActionDetails] = useState<string>("");
  const [followUpDate, setFollowUpDate] = useState<string>("");
  const [followUpStatus, setFollowUpStatus] = useState<string>("");
  const [followUpPriorityId, setFollowUpPriorityId] = useState<number | string>("");
  const [followUpStatusId, setFollowUpStatusId] = useState<number | string>("");

  // Reminder Fields
  const [reminderTitle, setReminderTitle] = useState<string>("");
  const [reminderDate, setReminderDate] = useState<string>("");
  const [reminderTime, setReminderTime] = useState<string>("");
  const [reminderAssignedTo, setReminderAssignedTo] = useState<number | string>("");
  const [reminderPriorityId, setReminderPriorityId] = useState<number | string>("");
  const [reminderStatusId, setReminderStatusId] = useState<number | string>("");
  const [reminderRemarks, setReminderRemarks] = useState<string>("");

  // Populate from existing activity
  useEffect(() => {
    if (isOpen && activity) {
      setIsSubmitted(false);
      setActivityType(activity.activityType || "");
      setSubject(activity.subject || "");
      setCustomerId(activity.customerId || "");
      setCustomerName(activity.customerName || "");
      setContactPerson(activity.contactPerson || "");
      setContactPhone(activity.contactPhone || "");
      setContactEmail(activity.contactEmail || "");
      if (activity.customerId) {
        setIsLoadingContacts(true);
        getContactsForCustomer(activity.customerId)
          .then(async (list) => {
            const contactsMap = new Map<string, Contact>();

            // If activity has contactPerson, add it
            if (activity.contactPerson) {
              contactsMap.set(activity.contactPerson.toLowerCase(), {
                contactId: 0,
                companyId: Number(activity.customerId),
                fullName: activity.contactPerson,
                designation: "Primary Contact",
                department: null,
                mobileNo: activity.contactPhone || null,
                altMobileNo: null,
                emailAddress: activity.contactEmail || null,
                altEmailAddress: null,
                isPrimary: true,
                isActive: true,
              });
            }

            // Also enrich with customer details from master
            try {
              const fullCust = await getCustomerById(Number(activity.customerId));
              if (fullCust) {
                const primaryName = (fullCust.contactPerson || fullCust.customerName)?.trim();
                if (primaryName && !contactsMap.has(primaryName.toLowerCase())) {
                  contactsMap.set(primaryName.toLowerCase(), {
                    contactId: 0,
                    companyId: Number(activity.customerId),
                    fullName: primaryName,
                    designation: (fullCust as any).designation || "Primary Contact",
                    department: (fullCust as any).department || null,
                    mobileNo: (fullCust.phone || (fullCust as any).mobile || "")?.trim() || null,
                    altMobileNo: (fullCust.alternateMobile || "")?.trim() || null,
                    emailAddress: (fullCust.email || (fullCust as any).emailAddress || "")?.trim() || null,
                    altEmailAddress: (fullCust.alternateEmail || "")?.trim() || null,
                    isPrimary: true,
                    isActive: true,
                  });
                }
              }
            } catch {}

            (list || []).forEach((c: Contact) => {
              if (c.fullName) {
                const key = c.fullName.toLowerCase();
                const existing = contactsMap.get(key);
                if (existing) {
                  contactsMap.set(key, { ...existing, ...c });
                } else {
                  contactsMap.set(key, c);
                }
              }
            });

            setCompanyContacts(Array.from(contactsMap.values()));
          })
          .catch(() => {})
          .finally(() => {
            setIsLoadingContacts(false);
          });
      } else {
        setCompanyContacts([]);
      }
      if (activity.assignedType === "Team" || activity.assignedTeamName) {
        setAssignedType("Team");
        setAssignedTeamId(String(activity.assignedTeamId || ""));
        setAssignedTeamName(activity.assignedTeamName || "");
      } else {
        setAssignedType("Employee");
        setAssignedEmployeeId(activity.assignedEmployeeId || "");
        setAssignedEmployeeName(activity.assignedEmployeeName || "");
      }
      setActivityDate(activity.activityDate || "");
      const rawTime = (activity.activityTime || "").trim();
      const amPmMatch = rawTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
      let normalizedTime = rawTime;
      if (amPmMatch) {
        let hrs = parseInt(amPmMatch[1], 10);
        const mins = amPmMatch[2];
        const period = amPmMatch[3].toUpperCase();
        if (period === "PM" && hrs < 12) hrs += 12;
        if (period === "AM" && hrs === 12) hrs = 0;
        normalizedTime = `${String(hrs).padStart(2, "0")}:${mins}`;
      } else if (/^\d{2}:\d{2}:\d{2}/.test(rawTime)) {
        normalizedTime = rawTime.slice(0, 5);
      }
      setActivityTime(normalizedTime);
      setStatus(activity.status || "");
      setStatusDescription(activity.statusDescription || "");
      setDiscussionNotes(activity.discussionNotes || "");
      setOutcome(activity.outcome || activity.callOutcome || "");
      setSubType(activity.activitySubType || activity.callType || activity.meetingType || "");
      setLocation(activity.location || "");
      setPriority(activity.priority || "Medium");
      setNextActionDetails(activity.nextActionDetails || "");
      setFollowUpDate(activity.followUpDate || activity.activityDate || "");
      setFollowUpStatus(activity.followUpStatus || "");
      setFollowUpPriorityId(activity.followUpPriorityId || "");
      setFollowUpStatusId(activity.followUpStatusId || "");
      setReminderTitle(`Reminder: ${activity.customerName || activity.subject || "Sales Activity"}`);
      setReminderDate(activity.nextActionDate || activity.activityDate || "");
      setReminderTime(activity.activityTime || "10:00");
      setReminderAssignedTo(activity.assignedEmployeeId || "");
      setReminderPriorityId(activity.followUpPriorityId || "");
      setReminderStatusId(activity.followUpStatusId || "");
      setReminderRemarks(activity.nextActionDetails || "");
      setDocumentType(activity.documentCategory || "");
      setEnquiryRef(activity.relatedRecordCode || "");
      setAttachmentRemarks("");

      const existingFiles: ActivityAttachment[] = [
        ...(activity.photographs || []),
        ...(activity.documents || []),
      ];
      setAttachments(existingFiles);

      const loadOptions = async () => {
        try {
          const [
            cData,
            eData,
            actOutcomes,
            invs,
            actTypes,
            custStatuses,
            dTypes,
            roleList,
            teamList,
            prioWithFb,
            enqList,
          ] = await Promise.all([
            getCustomerOptions(),
            getEmployeeOptions(),
            getActivityOutcomes(),
            getFollowUpIntervals(),
            getAllActivityTypes(),
            getAllCustomerStatuses(),
            getDocumentTypes(),
            getRoleBasedAssignees(userRoleCategory),
            getAssigneeTeams(),
            getPrioritiesWithFallback(),
            getRelatedRecordOptions(activity.customerId),
          ]);

          setCustomers(cData);
          setEmployees(eData);
          setRoleAssignees(roleList);
          setTeams(teamList);
          setPriorityOptions(prioWithFb);
          setOutcomes(actOutcomes.filter((o: any) => o.isActive));
          setIntervals(invs.filter((i: any) => i.isActive));
          setMasterActivityTypes(actTypes.filter((a: any) => a.isActive));
          setCustomerStatuses(custStatuses.filter((s: any) => s.isActive));
          setDocTypes(dTypes.filter((d: any) => d.isActive));
          setRelatedOptions(enqList);

          if (activity.customerId) {
            const matchedCust = cData.find((c) => String(c.id) === String(activity.customerId));
            let custData: any = matchedCust;
            if (matchedCust && !custData.directorName && !custData.bdeUserName) {
              try {
                const fullCust = await getCustomerById(Number(activity.customerId));
                if (fullCust) {
                  custData = {
                    ...matchedCust,
                    ...fullCust,
                    directorId: fullCust.directorId ?? (fullCust as any).DirectorId,
                    directorName: fullCust.directorName ?? (fullCust as any).DirectorName,
                    bdeUserId: fullCust.bdeUserId ?? (fullCust as any).BDEUserId,
                    bdeUserName: fullCust.bdeUserName ?? (fullCust as any).BDEUserName,
                    salesCoordinatorId: fullCust.salesCoordinatorId ?? (fullCust as any).SalesCoordinatorId,
                    salesCoordinatorName: fullCust.salesCoordinatorName ?? (fullCust as any).SalesCoordinatorName,
                  };
                }
              } catch {}
            }
            if (custData) {
              const reps: CompanySalesRep[] = [];
              const seen = new Set<string>();

              const bdeName = cleanName(custData.bdeUserName || custData.BDEUserName);
              const bdeId = custData.bdeUserId || custData.BDEUserId;
              if (bdeName || bdeId) {
                const idStr = String(bdeId || `bde-${bdeName}`);
                if (!seen.has(idStr)) {
                  seen.add(idStr);
                  reps.push({
                    id: idStr,
                    name: `${bdeName || "BDE User"} (BDE)`,
                    role: "BDE",
                    rawName: bdeName || "BDE User",
                  });
                }
              }

              const dirName = cleanName(custData.directorName || custData.DirectorName);
              const dirId = custData.directorId || custData.DirectorId;
              if (dirName || dirId) {
                const idStr = String(dirId || `dir-${dirName}`);
                if (!seen.has(idStr)) {
                  seen.add(idStr);
                  reps.push({
                    id: idStr,
                    name: `${dirName || "Director"} (Director)`,
                    role: "Director",
                    rawName: dirName || "Director",
                  });
                }
              }

              const scName = cleanName(custData.salesCoordinatorName || custData.SalesCoordinatorName);
              const scId = custData.salesCoordinatorId || custData.SalesCoordinatorId;
              if (scName || scId) {
                const idStr = String(scId || `sc-${scName}`);
                if (!seen.has(idStr)) {
                  seen.add(idStr);
                  reps.push({
                    id: idStr,
                    name: `${scName || "Coordinator"} (Sales Coordinator)`,
                    role: "Coordinator",
                    rawName: scName || "Coordinator",
                  });
                }
              }

              setCompanySalesReps(reps);
            }
          }

          // Auto-match priorityId and statusId if existing
          if (activity.priority) {
            const matchedPrio = prioWithFb.find(
              (p: any) => p.name.toLowerCase() === activity.priority?.toLowerCase()
            );
            if (matchedPrio) {
              setFollowUpPriorityId(matchedPrio.id);
              setReminderPriorityId(matchedPrio.id);
            }
          }
          if (activity.followUpStatus) {
            const matchedStatus = custStatuses.find(
              (s: any) => s.statusName.toLowerCase() === activity.followUpStatus?.toLowerCase()
            );
            if (matchedStatus) {
              setFollowUpStatusId(matchedStatus.customerStatusId);
              setReminderStatusId(matchedStatus.customerStatusId);
            }
          }
        } catch {
          toast.error("Failed to load options.");
        }
      };
      loadOptions();
    }
  }, [isOpen, activity, userRoleCategory]);

  // Support ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isLoading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen || !activity) return null;

  const handleCustomerChange = async (selectedCustomerId: string) => {
    setCustomerId(selectedCustomerId);
    getRelatedRecordOptions(selectedCustomerId).then(setRelatedOptions).catch(() => {});
    const matched = customers.find((c) => String(c.id) === String(selectedCustomerId));
    if (matched) {
      const cName = matched.companyName || matched.name;
      setCustomerName(cName);

      // Fetch complete customer details to guarantee Director & BDE User are loaded
      let custData: any = matched;
      if (!custData.directorName && !custData.bdeUserName) {
        try {
          const fullCust = await getCustomerById(Number(selectedCustomerId));
          if (fullCust) {
            custData = {
              ...matched,
              ...fullCust,
              directorId: fullCust.directorId ?? (fullCust as any).DirectorId,
              directorName: fullCust.directorName ?? (fullCust as any).DirectorName,
              bdeUserId: fullCust.bdeUserId ?? (fullCust as any).BDEUserId,
              bdeUserName: fullCust.bdeUserName ?? (fullCust as any).BDEUserName,
              salesCoordinatorId: fullCust.salesCoordinatorId ?? (fullCust as any).SalesCoordinatorId,
              salesCoordinatorName: fullCust.salesCoordinatorName ?? (fullCust as any).SalesCoordinatorName,
            };
          }
        } catch {
          // fallback to matched
        }
      }

      // Build customer-specific Sales Reps (Director & BDE selected during customer creation)
      const reps: CompanySalesRep[] = [];
      const seen = new Set<string>();

      const bdeName = cleanName(custData.bdeUserName || custData.BDEUserName);
      const bdeId = custData.bdeUserId || custData.BDEUserId;
      if (bdeName || bdeId) {
        const idStr = String(bdeId || `bde-${bdeName}`);
        if (!seen.has(idStr)) {
          seen.add(idStr);
          reps.push({
            id: idStr,
            name: `${bdeName || "BDE User"} (BDE)`,
            role: "BDE",
            rawName: bdeName || "BDE User",
          });
        }
      }

      const dirName = cleanName(custData.directorName || custData.DirectorName);
      const dirId = custData.directorId || custData.DirectorId;
      if (dirName || dirId) {
        const idStr = String(dirId || `dir-${dirName}`);
        if (!seen.has(idStr)) {
          seen.add(idStr);
          reps.push({
            id: idStr,
            name: `${dirName || "Director"} (Director)`,
            role: "Director",
            rawName: dirName || "Director",
          });
        }
      }

      const scName = cleanName(custData.salesCoordinatorName || custData.SalesCoordinatorName);
      const scId = custData.salesCoordinatorId || custData.SalesCoordinatorId;
      if (scName || scId) {
        const idStr = String(scId || `sc-${scName}`);
        if (!seen.has(idStr)) {
          seen.add(idStr);
          reps.push({
            id: idStr,
            name: `${scName || "Coordinator"} (Sales Coordinator)`,
            role: "Coordinator",
            rawName: scName || "Coordinator",
          });
        }
      }

      setCompanySalesReps(reps);

      // Automatic selection of Sales Rep for this Company
      if (reps.length > 0) {
        const defaultRep = reps.find((r) => r.role === "BDE") || reps.find((r) => r.role === "Director") || reps[0];
        setAssignedEmployeeId(defaultRep.id);
        setAssignedEmployeeName(defaultRep.rawName);
      } else {
        setAssignedEmployeeId("");
        setAssignedEmployeeName("");
      }
      setIsLoadingContacts(true);
      try {
        const contactList = await getContactsForCustomer(selectedCustomerId);

        // Build a unified contact map combining:
        // 1. Primary contact from Customer Master (c.contactPerson / c.customerName, phone, email)
        // 2. Extra contacts array attached to customer record
        // 3. Contacts from Contact Master API (tbl_Contact)
        const contactsMap = new Map<string, Contact>();

        // (A) Primary contact from customer record
        const primaryPersonName = (
          custData.contactPerson ||
          matched.contactPerson ||
          (matched.name && matched.name !== matched.companyName ? matched.name : "")
        )?.trim();

        if (primaryPersonName) {
          contactsMap.set(primaryPersonName.toLowerCase(), {
            contactId: 0,
            companyId: Number(selectedCustomerId),
            fullName: primaryPersonName,
            designation: custData.designation || (custData as any).contactDesignation || "Primary Contact",
            department: custData.department || (custData as any).contactDepartment || null,
            mobileNo: (matched.phone || custData.phone || custData.mobile || "")?.trim() || null,
            altMobileNo: (custData.altMobile || (custData as any).alternateMobile || "")?.trim() || null,
            emailAddress: (matched.email || custData.email || custData.emailAddress || "")?.trim() || null,
            altEmailAddress: (custData.altEmail || (custData as any).alternateEmail || "")?.trim() || null,
            isPrimary: true,
            isActive: true,
          });
        }

        // (B) Additional contacts on customer object (if any)
        const rawCustomerContacts: any[] = Array.isArray(custData.contactPersons)
          ? custData.contactPersons
          : Array.isArray((custData as any).contacts)
          ? (custData as any).contacts
          : [];

        rawCustomerContacts.forEach((rc: any) => {
          const fName = (rc.fullName || rc.name || rc.contactPerson || "").trim();
          if (fName) {
            const key = fName.toLowerCase();
            if (!contactsMap.has(key)) {
              contactsMap.set(key, {
                contactId: Number(rc.contactId || rc.id || 0),
                companyId: Number(selectedCustomerId),
                fullName: fName,
                designation: rc.designation || null,
                department: rc.department || null,
                mobileNo: rc.mobileNo || rc.phone || rc.mobile || null,
                altMobileNo: rc.altMobileNo || null,
                emailAddress: rc.emailAddress || rc.email || null,
                altEmailAddress: rc.altEmailAddress || null,
                isPrimary: Boolean(rc.isPrimary),
                isActive: rc.isActive !== false,
              });
            }
          }
        });

        // (C) Contacts from Contact Master API (tbl_Contact)
        (contactList || []).forEach((c: Contact) => {
          const fName = (c.fullName || "").trim();
          if (fName) {
            const key = fName.toLowerCase();
            const existing = contactsMap.get(key);
            if (existing) {
              contactsMap.set(key, {
                ...existing,
                ...c,
                contactId: c.contactId || existing.contactId,
                mobileNo: c.mobileNo || existing.mobileNo,
                emailAddress: c.emailAddress || existing.emailAddress,
                designation: c.designation || existing.designation,
              });
            } else {
              contactsMap.set(key, c);
            }
          }
        });

        const unifiedContacts = Array.from(contactsMap.values());
        setCompanyContacts(unifiedContacts);

        if (unifiedContacts.length > 0) {
          const selected = unifiedContacts.find((c) => c.isPrimary) || unifiedContacts[0];
          setContactPerson(selected.fullName);
          setContactPhone(selected.mobileNo || selected.altMobileNo || "");
          setContactEmail(selected.emailAddress || selected.altEmailAddress || "");
        } else {
          setContactPerson("");
          setContactPhone(matched.phone || "");
          setContactEmail(matched.email || "");
        }
      } catch (err) {
        console.error("Failed to load contacts for company:", err);
      } finally {
        setIsLoadingContacts(false);
      }
    } else {
      setCustomerName("");
      setCompanyContacts([]);
      setContactPerson("");
      setContactPhone("");
      setContactEmail("");
    }
  };

  const handleContactPersonChange = (selectedVal: string) => {
    if (selectedVal === "__add_new__") {
      if (!customerId) {
        toast.error("Please select a company first.");
        return;
      }
      setIsAddContactModalOpen(true);
      return;
    }
    setContactPerson(selectedVal);
    const matched = companyContacts.find((c) => c.fullName === selectedVal);
    if (matched) {
      setContactPhone(matched.mobileNo || matched.altMobileNo || "");
      setContactEmail(matched.emailAddress || matched.altEmailAddress || "");
    }
  };

  const handleEmployeeChange = (selectedEmpId: string) => {
    setAssignedEmployeeId(selectedEmpId);
    const matchedRep = companySalesReps.find((r) => r.id === selectedEmpId);
    if (matchedRep) {
      setAssignedEmployeeName(matchedRep.rawName);
      return;
    }
    const matchedRole = roleAssignees.find((r) => r.id === selectedEmpId);
    if (matchedRole) {
      setAssignedEmployeeName(cleanName(matchedRole.name));
      return;
    }
    const matched = employees.find((e) => e.id === selectedEmpId);
    if (matched) {
      setAssignedEmployeeName(matched.name);
    } else {
      setAssignedEmployeeName("");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newDocs: ActivityAttachment[] = Array.from(files).map((file) => ({
      id: `DOC-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: file.name,
      size: file.size,
      type: file.type,
      isImage: file.type.startsWith("image/"),
      url: URL.createObjectURL(file),
      uploadedAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      documentType: documentType || "Document",
      remarks: attachmentRemarks,
      file,
    }));

    setAttachments((prev) => [...prev, ...newDocs]);
    toast.success(`${newDocs.length} attachment(s) added.`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((d) => d.id !== id));
  };

  const validateForm = (): boolean => {
    if (!customerId && !customerName.trim()) {
      toast.error("Please select a Customer Account.");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitted(true);

    if (!validateForm()) {
      return;
    }

    const finalSubject =
      subject.trim() || `${activityType}: ${customerName.trim()}`;
    const finalNotes =
      discussionNotes.trim() ||
      `Updated ${activityType.toLowerCase()} discussion with client.`;

    const payload: SalesActivityUpdatePayload = {
      id: activity.id,
      activityType: activityType as ActivityType,
      subject: finalSubject,
      customerId: customerId || activity.customerId,
      customerName: customerName.trim(),
      contactPerson: contactPerson.trim(),
      contactPhone: contactPhone.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
      assignedEmployeeId: assignedEmployeeId || activity.assignedEmployeeId,
      assignedEmployeeName:
        assignedEmployeeName.trim() || activity.assignedEmployeeName,
      activityDate,
      activityTime,
      status: status as ActivityStatus,
      statusDescription: statusDescription.trim() || undefined,
      discussionNotes: finalNotes,
      outcome: outcome.trim() || undefined,

      callType: activityType === "Phone Call" ? subType : undefined,
      meetingType:
        activityType.includes("Meeting") || activityType.includes("Visit")
          ? subType
          : undefined,
      activitySubType: subType.trim() || undefined,
      location: location.trim() || undefined,

      // Follow-Up & Reminder Tracker
      followUpDate: followUpDate || undefined,
      nextActionDate: nextActionDate || undefined,
      dueTime: reminderTime || "10:30 AM",
      priority: priority || "Medium",
      followUpPriorityId: followUpPriorityId ? Number(followUpPriorityId) : undefined,
      followUpStatusId: followUpStatusId ? Number(followUpStatusId) : undefined,
      followUpStatus: followUpStatus || undefined,
      nextActionDetails: nextActionDetails.trim() || undefined,
      assignedType: assignedType,
      assignedTeamId: assignedType === "Team" ? assignedTeamId : undefined,
      assignedTeamName: assignedType === "Team" ? assignedTeamName : undefined,
      reminderTitle: reminderTitle.trim() || undefined,
      reminderDate: reminderDate || nextActionDate || undefined,
      reminderTime: reminderTime || undefined,
      reminderPriorityId: reminderPriorityId ? Number(reminderPriorityId) : undefined,
      reminderRemarks: reminderRemarks.trim() || nextActionDetails.trim() || undefined,

      // Association
      relatedRecordType: (enquiryRef.trim() ? "Enquiry" : "None"),
      relatedRecordCode: enquiryRef.trim() || undefined,

      // Document Category & Files
      documentCategory: documentType || undefined,
      photographs: attachments.filter((a) => a.isImage),
      documents: attachments.filter((a) => !a.isImage),
    };

    setIsLoading(true);
    try {
      await updateSalesActivity(payload);
      // Upload any new raw files via uploadSalesAttachment
      const actId = Number(activity.id) || null;
      const cId = customerId ? Number(customerId) : null;
      for (const att of attachments) {
        if (att.file) {
          try {
            await uploadSalesAttachment({
              file: att.file,
              documentType: att.documentType || documentType || "General",
              customerId: cId,
              salesActivityId: actId,
              enquiryId: enquiryRef.trim() || undefined,
              remarks: att.remarks || attachmentRemarks || undefined,
            });
          } catch (uploadErr) {
            console.warn("Attachment upload fallback handled", uploadErr);
          }
        }
      }
      // Sync Reminder to backend /api/Reminder
      if (reminderDate || reminderTitle) {
        try {
          await createReminder({
            companyId: Number(customerId) || 1,
            assignedTo: Number(reminderAssignedTo) || (assignedEmployeeId ? Number(assignedEmployeeId) : 1),
            reminderStatusId: reminderStatusId ? Number(reminderStatusId) : 1,
            title: reminderTitle.trim() || `Reminder: ${customerName.trim() || finalSubject}`,
            reminderDate: reminderDate || activityDate || new Date().toISOString(),
            reminderTime: reminderTime || "10:00:00",
            remarks: reminderRemarks.trim() || nextActionDetails.trim() || finalSubject,
            priorityId: reminderPriorityId ? Number(reminderPriorityId) : 1,
            createdBy: 1,
            isActive: true,
            isDeleted: false,
          });
        } catch (remErr) {
          console.warn("createReminder backend API call error:", remErr);
        }
      }

      // Sync Subject / Purpose & Discussion Notes to ActivityType in backend
      const matchedAct = masterActivityTypes.find(
        (a) => a.activityName.toLowerCase() === (activityType || "").toLowerCase()
      );
      if (matchedAct && matchedAct.id) {
        try {
          await updateActivityType(matchedAct.id, {
            id: matchedAct.id,
            activityName: matchedAct.activityName,
            activitySubType: subType.trim() || matchedAct.activitySubType || "",
            subjectPurpose: finalSubject,
            discussionNotesMOM: finalNotes,
            isActive: true,
            isDeleted: false,
          });
        } catch (actErr) {
          console.warn("Syncing ActivityType subjectPurpose/discussionNotesMOM error:", actErr);
        }
      }

      // Sync FollowUp to backend /api/FollowUp
      if (followUpDate || nextActionDate) {
        try {
          await createFollowUp({
            companyId: Number(customerId) || 0,
            userId: assignedEmployeeId ? Number(assignedEmployeeId) : undefined,
            followUpDate: followUpDate || new Date().toISOString().split("T")[0],
            nextFollowUpDate: nextActionDate || undefined,
            statusId: followUpStatusId ? Number(followUpStatusId) : undefined,
            priorityId: followUpPriorityId ? Number(followUpPriorityId) : undefined,
            remarks: nextActionDetails.trim() || finalSubject,
            isActive: true,
            isDeleted: false,
          });
        } catch (fuErr) {
          console.warn("createFollowUp backend API call error:", fuErr);
        }
      }

      toast.success("Sales activity updated successfully!");
      onSuccess();
      onClose();
    } catch {
      toast.error("Failed to update sales activity.");
    } finally {
      setIsLoading(false);
    }
  };



  const labelStyle =
    "text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block";
  const RequiredAst = () => <span className="text-red-500 ml-1">*</span>;
  const baseInputStyle =
    "w-full rounded-lg px-4 py-2.5 outline-none border border-gray-300 bg-white text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition text-gray-800 placeholder-gray-400 min-h-[42px]";

  const content = (
    <section className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.08)] animate-in slide-in-from-top-4 duration-300">
      <div className="flex flex-col overflow-hidden">
        {/* Customer & Activity Form Header */}
        <div className="flex justify-between items-center bg-[#FF7900] text-white px-6 py-4 shrink-0 border-b border-[#e06800]">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight">
              Edit Sales Activity
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition shrink-0 cursor-pointer"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>
        {/* Unified Customer Module Style Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 bg-gray-50/60">
          <div className="p-4 sm:p-5 space-y-4 max-h-[80vh] overflow-y-auto">
            {/* SECTION 1: ACTIVITY DETAILS */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5 text-[#FF7900] font-bold text-base border-b border-orange-100 pb-2.5">
                <Building size={16} />
                <span>Section 1 - Activity Details</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-4">
                {/* 1. Company Name */}
                <div className="relative">
                  <label className={labelStyle}>
                    Company Name <RequiredAst />
                  </label>
                  <SearchableSelect
                    value={customerId}
                    onChange={(val) => handleCustomerChange(String(val))}
                    options={customers.map((c) => {
                      const displayTitle =
                        c.companyName && c.companyName !== c.name
                          ? `${c.companyName} (${c.name})`
                          : c.name || c.companyName;
                      return {
                        value: c.id,
                        label: displayTitle || c.name || "Customer",
                      };
                    })}
                    placeholder="Select Company..."
                    hasError={Boolean(isSubmitted && !customerId)}
                  />
                </div>

                {/* 2. Assigned Sales Rep / Director */}
                {userRoleCategory !== "Director" ? (
                  <div className="relative">
                    <label className={labelStyle}>
                      {userRoleCategory === "BDE"
                        ? "Assigned Director"
                        : userRoleCategory === "SalesPerson"
                        ? "Assigned BDE User"
                        : "Assigned Sales Rep"} <RequiredAst />
                    </label>
                    <SearchableSelect
                      value={assignedEmployeeId}
                      onChange={(val) => handleEmployeeChange(String(val))}
                      isDisabled={!customerId}
                      options={
                        companySalesReps.length > 0
                          ? companySalesReps.map((e) => ({ value: e.id, label: e.name }))
                          : roleAssignees.map((e) => ({
                              value: e.id,
                              label: `${cleanName(e.name)}${e.role ? ` (${e.role})` : ""}`,
                            }))
                      }
                      placeholder={!customerId ? "Select a company first..." : "Select Sales Rep..."}
                      hasError={Boolean(isSubmitted && !assignedEmployeeId)}
                    />
                  </div>
                ) : (
                  <div className="relative">
                    <label className={labelStyle}>Activity Creator / Owner</label>
                    <div className="w-full rounded-lg px-4 py-2.5 border border-slate-200 bg-slate-50 text-sm text-slate-700 font-semibold flex items-center justify-between min-h-[42px]">
                      <span>{assignedEmployeeName || user?.name || "Director"}</span>
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                        Director (Self)
                      </span>
                    </div>
                  </div>
                )}

                {/* 3. Contact Person */}
                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block">
                      Contact Person
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (!customerId) {
                          toast.error("Please select a company first.");
                          return;
                        }
                        setIsAddContactModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF7900] hover:text-[#e06800] hover:underline cursor-pointer transition"
                    >
                      <UserPlus size={12} />
                      <span>+ Add Contact</span>
                    </button>
                  </div>
                  <SearchableSelect
                    value={contactPerson}
                    onChange={(val) => handleContactPersonChange(String(val))}
                    isDisabled={isLoadingContacts || !customerId}
                    options={companyContacts.map((c) => ({
                      value: c.fullName,
                      label: `${c.fullName}${c.designation ? ` (${c.designation})` : ""}`,
                    }))}
                    placeholder={
                      !customerId
                        ? "Select a company first..."
                        : isLoadingContacts
                        ? "Loading contact persons..."
                        : companyContacts.length === 0
                        ? "No contacts found - click + Add Contact"
                        : "Select Contact Person..."
                    }
                  />
                </div>

                {/* 5. Contact Phone */}
                <div className="relative">
                  <label className={labelStyle}>Contact Phone</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder=""
                      className={baseInputStyle}
                    />
                    <Phone size={15} className="absolute right-3.5 top-3.5 text-gray-400 pointer-events-none" />
                  </div>
                </div>

                {/* 6. Contact Email */}
                <div className="relative">
                  <label className={labelStyle}>Contact Email</label>
                  <div className="relative">
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder=""
                      className={baseInputStyle}
                    />
                    <Mail size={15} className="absolute right-3.5 top-3.5 text-gray-400 pointer-events-none" />
                  </div>
                </div>

                {/* 6. Activity Date */}
                <div className="relative">
                  <label className={labelStyle}>
                    Activity Date <RequiredAst />
                  </label>
                  <input
                    type="date"
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    className={`${baseInputStyle} ${
                      isSubmitted && !activityDate ? "border-red-500" : ""
                    }`}
                    required
                  />
                </div>

                {/* 7. Activity Type */}
                <div className="relative">
                  <label className={labelStyle}>
                    Activity Type <RequiredAst />
                  </label>
                  <SearchableSelect
                    value={activityType}
                    onChange={(val) => {
                      const newType = String(val) as ActivityType;
                      setActivityType(newType);
                      const matchedAct = masterActivityTypes.find(
                        (a) => a.activityName === newType
                      );
                      if (matchedAct) {
                        if (matchedAct.subjectPurpose) setSubject(matchedAct.subjectPurpose);
                        if (matchedAct.discussionNotesMOM) setDiscussionNotes(matchedAct.discussionNotesMOM);
                      }
                    }}
                    options={masterActivityTypes.map((act) => ({
                      value: act.activityName,
                      label: act.activityName,
                    }))}
                    placeholder="Select Activity Type..."
                    hasError={Boolean(isSubmitted && !activityType)}
                  />
                </div>

                {/* 8. Sub Activity */}
                <div className="relative">
                  <label className={labelStyle}>Sub Activity</label>
                  <input
                    type="text"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    placeholder="Enter Sub Activity..."
                    className={baseInputStyle}
                  />
                </div>

                {/* 9. Status */}
                <div className="relative">
                  <label className={labelStyle}>
                    Status <RequiredAst />
                  </label>
                  <SearchableSelect
                    value={status}
                    onChange={(val) => {
                      const newStatus = String(val);
                      setStatus(newStatus as ActivityStatus);
                      const matched = customerStatuses.find(
                        (cs) => cs.statusName.toLowerCase() === newStatus.toLowerCase()
                      );
                      if (matched && matched.description) {
                        setStatusDescription(matched.description);
                      }
                    }}
                    options={customerStatuses.map((cs) => ({
                      value: cs.statusName,
                      label: cs.statusName,
                    }))}
                    placeholder="Select Status..."
                    hasError={Boolean(isSubmitted && !status)}
                  />
                </div>

                {/* 10. Activity Time */}
                <div className="relative">
                  <label className={labelStyle}>
                    Activity Time <RequiredAst />
                  </label>
                  <input
                    type="time"
                    value={activityTime}
                    onChange={(e) => setActivityTime(e.target.value)}
                    className={`${baseInputStyle} ${isSubmitted && !activityTime ? "border-red-500" : ""}`}
                    required
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: DISCUSSION & NOTES */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5 text-[#FF7900] font-bold text-base border-b border-orange-100 pb-2.5">
                <Clock size={16} />
                <span>Section 2 - Discussion & Notes</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Subject / Purpose */}
                <div className="relative">
                  <label className={labelStyle}>Subject / Purpose</label>
                  <textarea
                    rows={4}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder=""
                    className={`${baseInputStyle} resize-y min-h-[110px]`}
                  />
                </div>

                {/* Discussion Notes & MOM */}
                <div className="relative">
                  <label className={labelStyle}>Discussion Notes & MOM</label>
                  <textarea
                    rows={4}
                    value={discussionNotes}
                    onChange={(e) => setDiscussionNotes(e.target.value)}
                    placeholder=""
                    className={`${baseInputStyle} resize-y min-h-[110px]`}
                  />
                </div>
              </div>
            </div>

            {/* SECTION 3: SALES ATTACHMENTS (INLINE, ONE UNDER THE OTHER) */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 text-[#FF7900] font-bold text-base border-b border-orange-100 pb-3">
                <Paperclip size={16} />
                <span>Section 3 - Sales Attachments</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                {/* Document Type */}
                <div className="relative">
                  <label className={labelStyle}>Document Type</label>
                  <SearchableSelect
                    value={documentType}
                    onChange={(val) => setDocumentType(String(val))}
                    options={docTypes.map((d) => ({
                      value: d.value,
                      label: d.label || d.value,
                    }))}
                    placeholder="Select Document Type..."
                  />
                </div>

                {/* Docs Attachments Browse */}
                <div className="relative">
                  <label className={labelStyle}>Docs Attachments</label>
                  <div className="flex border border-gray-300 rounded-lg overflow-hidden bg-white min-h-[42px]">
                    <div
                      className="grow px-4 py-2.5 text-gray-500 text-xs italic truncate"
                      title={attachments.map((f) => f.name).join(", ")}
                    >
                      {attachments.length > 0
                        ? `${attachments.length} file(s) selected: ${attachments.map((f) => f.name).join(", ")}`
                        : "Choose files..."}
                    </div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      multiple
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-[#154068] text-white px-5 font-bold text-xs hover:bg-[#0d3357] transition-colors cursor-pointer flex items-center gap-2 shrink-0"
                    >
                      <Paperclip size={14} />
                      Browse
                    </button>
                  </div>
                </div>

                {/* Linked Enquiry ID */}
                <div className="relative">
                  <label className={labelStyle}>Enquiry ID</label>
                  <SearchableSelect
                    value={enquiryRef}
                    onChange={(val) => setEnquiryRef(String(val))}
                    options={relatedOptions.map((opt) => ({
                      value: opt.code,
                      label: opt.title || opt.code,
                    }))}
                    placeholder="Select Enquiry ID..."
                  />
                </div>
              </div>

              {/* Selected / Attached Files List */}
              {attachments.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="p-3 border border-gray-200 rounded-xl bg-slate-50 flex items-center justify-between gap-2 shadow-xs"
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0 text-[#154068]">
                          {att.isImage ? "🖼️" : "📄"}
                        </div>
                        <div className="truncate text-left">
                          <p className="text-xs font-semibold text-gray-800 truncate" title={att.name}>
                            {att.name}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {(att.size / 1024).toFixed(0)} KB • {att.documentType || documentType || "Document"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        className="text-gray-400 hover:text-red-500 p-1 rounded-md hover:bg-white transition cursor-pointer shrink-0"
                        title="Remove"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SECTION 4: FOLLOW-UP & REMINDERS */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 text-[#FF7900] font-bold text-base border-b border-orange-100 pb-3">
                <Bell size={16} />
                <span>Section 4 - Follow-Up & Reminders</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                {/* 1. Follow-Up Date */}
                <div className="relative">
                  <label className={labelStyle}>Follow-Up Date</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className={baseInputStyle}
                  />
                </div>

                {/* 2. Next Follow-Up Date */}
                <div className="relative">
                  <label className={labelStyle}>Next Follow-Up Date</label>
                  <input
                    type="date"
                    value={nextActionDate}
                    onChange={(e) => setNextActionDate(e.target.value)}
                    className={baseInputStyle}
                  />
                </div>

                {/* 3. Follow-Up Status */}
                <div className="relative">
                  <label className={labelStyle}>Follow-Up Status</label>
                  <SearchableSelect
                    value={followUpStatusId}
                    onChange={(val) => {
                      const selId = String(val);
                      setFollowUpStatusId(selId);
                      const matched = customerStatuses.find(
                        (cs) => String(cs.customerStatusId) === selId
                      );
                      setFollowUpStatus(matched ? matched.statusName : "");
                    }}
                    options={customerStatuses.map((cs) => ({
                      value: cs.customerStatusId,
                      label: cs.statusName,
                    }))}
                    placeholder="Select Follow-Up Status..."
                  />
                </div>

                {/* 4. Priority Level */}
                <div className="relative">
                  <label className={labelStyle}>Priority Level</label>
                  <SearchableSelect
                    value={priority}
                    onChange={(val) => {
                      const selVal = String(val);
                      setPriority(selVal);
                      const matched = priorityOptions.find(
                        (p) => p.name.toLowerCase() === selVal.toLowerCase()
                      );
                      if (matched) {
                        setFollowUpPriorityId(matched.id);
                        setReminderPriorityId(matched.id);
                      }
                    }}
                    options={priorityOptions.map((prio) => ({
                      value: prio.name,
                      label: prio.name,
                    }))}
                    placeholder="Select Priority..."
                  />
                </div>

                {/* 4. Reminder Title */}
                <div className="relative">
                  <label className={labelStyle}>Reminder Title / Subject</label>
                  <input
                    type="text"
                    value={reminderTitle}
                    onChange={(e) => setReminderTitle(e.target.value)}
                    placeholder=""
                    className={baseInputStyle}
                  />
                </div>

                {/* 5. Reminder Date */}
                <div className="relative">
                  <label className={labelStyle}>Reminder Date</label>
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className={baseInputStyle}
                  />
                </div>

                {/* 6. Reminder Time */}
                <div className="relative">
                  <label className={labelStyle}>Reminder Time</label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className={baseInputStyle}
                  />
                </div>

                {/* Remarks Row: Follow-Up Remarks (Left) & Reminder Remarks (Right) */}
                <div className="col-span-1 md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Follow-Up Remarks */}
                  <div className="relative">
                    <label className={labelStyle}>Follow-Up Remarks</label>
                    <textarea
                      rows={3}
                      value={nextActionDetails}
                      onChange={(e) => setNextActionDetails(e.target.value)}
                      placeholder=""
                      className={`${baseInputStyle} resize-y min-h-[90px]`}
                    />
                  </div>

                  {/* Reminder Remarks / Notes */}
                  <div className="relative">
                    <label className={labelStyle}>Reminder Remarks / Details</label>
                    <textarea
                      rows={3}
                      value={reminderRemarks}
                      onChange={(e) => setReminderRemarks(e.target.value)}
                      placeholder=""
                      className={`${baseInputStyle} resize-y min-h-[90px]`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Footer matching Customer Module */}
          <div className="p-4 sm:p-5 bg-white flex justify-end gap-3 border-t border-gray-200 sticky bottom-0 z-10 shadow-xs">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className={buttonStyles.cancel}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isLoading}
              className={buttonStyles.save}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="animate-spin" size={16} /> Updating...
                </span>
              ) : (
                "Update Activity"
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Add New Contact Person Modal linked to Customer Master */}
      <AddActivityContactModal
        isOpen={isAddContactModalOpen}
        onClose={() => setIsAddContactModalOpen(false)}
        onSuccess={(newContact) => {
          setCompanyContacts((prev) => {
            const filtered = prev.filter(
              (c) => c.fullName.toLowerCase() !== newContact.fullName.toLowerCase()
            );
            return [newContact, ...filtered];
          });
          setContactPerson(newContact.fullName);
          setContactPhone(newContact.mobileNo || newContact.altMobileNo || "");
          setContactEmail(newContact.emailAddress || newContact.altEmailAddress || "");
        }}
        companyId={customerId}
        companyName={customerName}
      />
    </section>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-200">
        <div className="w-full max-w-7xl overflow-hidden rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200">
          {content}
        </div>
      </div>
    );
  }

  return content;
};

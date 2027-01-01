import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Upload, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import {
  productService,
  getApiErrorMessage,
  resolveImageUrl,
  saveProductImageCache,
  saveProductUom,
  saveProductMeta,
  getProductUom,
  resolveUomId,
  masterDataService,
} from "../services/quotationService";
import type { Product } from "../models/quotationModels";
import { STANDARD_UOMS } from "../utils/quotationCalculations";
import {
  getAllProductCategories,
  type ProductCategoryItem,
} from "../../RSM/Pages/Master/EnquiryMaster/ProductCategory/ProductCategoryService";
import {
  getActiveSectors,
  type SectorItem,
} from "../../RSM/Pages/Master/EnquiryMaster/Sector/SectorService";

interface UomOption {
  id: number;
  name: string;
  code?: string;
}

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (savedProduct: Product) => void;
  existingProductsCount?: number;
  editingProduct?: Product | null;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  existingProductsCount = 0,
  editingProduct = null,
}) => {
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Form fields
  const [itemCode, setItemCode] = useState<string>("");
  const [productName, setProductName] = useState<string>("");
  const [productCategoryId, setProductCategoryId] = useState<number | "">("");
  const [selectedSectorId, setSelectedSectorId] = useState<number | "">("");
  const [sectors, setSectors] = useState<SectorItem[]>([]);
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [brand, setBrand] = useState<string>("");
  const [model, setModel] = useState<string>("");
  const [size, setSize] = useState<string>("");
  const [specification, setSpecification] = useState<string>("");
  const [standardRate, setStandardRate] = useState<number>(0);
  const [gstRate, setGstRate] = useState<number>(18);
  const [defaultUom, setDefaultUom] = useState<string>("Nos");
  const [uoms, setUoms] = useState<UomOption[]>(STANDARD_UOMS);
  const [hsnCode, setHsnCode] = useState<string>("");
  const [purchaseRate, setPurchaseRate] = useState<number | string>("");
  const [profitPercentage, setProfitPercentage] = useState<number | string>("");
  const [stock, setStock] = useState<number | string>("");
  const [minStock, setMinStock] = useState<number | string>("");
  const [trackStock, setTrackStock] = useState<boolean>(true);
  const modalSpecRef = useRef<HTMLTextAreaElement>(null);

  // Image state
  const [productImage, setProductImage] = useState<string>("");
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imagePreviewError, setImagePreviewError] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load active product categories and UOMs dynamically when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    getActiveSectors().then((sectorList) => {
      if (cancelled) return;
      setSectors(sectorList);
    }).catch(() => {});
    getAllProductCategories().then((list) => {
      if (cancelled) return;
      const active = list
        .filter((c) => c.productCategoryIsActive && !c.productCategoryIsDeleted)
        .sort((a, b) => {
          const orderDiff = (a.productCategorySortOrder ?? 0) - (b.productCategorySortOrder ?? 0);
          if (orderDiff !== 0) return orderDiff;
          return a.productCategoryName.localeCompare(b.productCategoryName);
        });
      setCategories(active);
      if (editingProduct?.productCategoryId) {
        const matchedCat = active.find(
          (c) => c.productCategoryId === editingProduct.productCategoryId,
        );
        setSelectedSectorId(matchedCat?.sectorId ? matchedCat.sectorId : "");
      } else {
        setSelectedSectorId("");
      }
    });
    masterDataService.getUnitOfMeasures().then((list) => {
      if (cancelled || list.length === 0) return;
      setUoms(list);
      if (editingProduct?.unitOfMeasurementId) {
        const matched = list.find((u) => u.id === editingProduct.unitOfMeasurementId);
        const cachedUom = getProductUom(editingProduct.productId, editingProduct);
        if (matched && !cachedUom && !editingProduct.uom) {
          setDefaultUom(matched.name);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, editingProduct]);

  // Initialize form state when opened or when editingProduct changes
  useEffect(() => {
    if (!isOpen) return;

    if (editingProduct) {
      setItemCode(editingProduct.itemCode || "");
      setProductName(editingProduct.productName || "");
      setProductCategoryId(
        editingProduct.productCategoryId != null && editingProduct.productCategoryId > 0
          ? editingProduct.productCategoryId
          : "",
      );
      setBrand(editingProduct.brand || "");
      setModel(editingProduct.model || "");
      setSize(editingProduct.size || "");
      setSpecification(editingProduct.specification || "");
      setStandardRate(
        editingProduct.standardRate != null && !isNaN(Number(editingProduct.standardRate))
          ? Number(editingProduct.standardRate)
          : 0
      );
      setGstRate(
        editingProduct.gstRate != null && !isNaN(Number(editingProduct.gstRate))
          ? Number(editingProduct.gstRate)
          : 18
      );
      const existingUom =
        editingProduct.unitName ||
        editingProduct.uom ||
        getProductUom(editingProduct.productId, editingProduct) ||
        STANDARD_UOMS.find((u) => u.id === editingProduct.unitOfMeasurementId)?.name ||
        "Nos";
      setDefaultUom(existingUom);
      setHsnCode(editingProduct.hsnCode || "");
      setPurchaseRate(
        editingProduct.purchaseRate != null && !isNaN(Number(editingProduct.purchaseRate))
          ? Number(editingProduct.purchaseRate)
          : ""
      );
      setProfitPercentage(
        editingProduct.profitPercentage != null && !isNaN(Number(editingProduct.profitPercentage))
          ? Number(editingProduct.profitPercentage)
          : editingProduct.profit != null && !isNaN(Number(editingProduct.profit))
            ? Number(editingProduct.profit)
            : ""
      );
      setStock(
        editingProduct.stock != null && !isNaN(Number(editingProduct.stock))
          ? Number(editingProduct.stock)
          : ""
      );
      setMinStock(
        editingProduct.minStock != null && !isNaN(Number(editingProduct.minStock))
          ? Number(editingProduct.minStock)
          : ""
      );
      setTrackStock(
        editingProduct.trackStock !== undefined ? Boolean(editingProduct.trackStock) : true
      );
      const existingImg =
        editingProduct.productImage || editingProduct.productImagePath || editingProduct.imageUrl || "";
      setProductImage(existingImg);
      setSelectedImageFile(null);
      setImagePreview(resolveImageUrl(existingImg) || existingImg || null);
      setImagePreviewError(false);
    } else {
      setItemCode(`PRD-${String(existingProductsCount + 1).padStart(2, "0")}`);
      setProductName("");
      setSelectedSectorId("");
      setProductCategoryId("");
      setBrand("ISQUARE");
      setModel("");
      setSize("");
      setSpecification("");
      setStandardRate(25000);
      setGstRate(18);
      setDefaultUom("Nos");
      setHsnCode("");
      setPurchaseRate("");
      setProfitPercentage("");
      setStock("");
      setMinStock("");
      setTrackStock(true);
      setProductImage("");
      setImagePreview(null);
      setImagePreviewError(false);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [isOpen, editingProduct, existingProductsCount]);

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileType = file.type.toLowerCase();
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    const isValidFormat =
      ALLOWED_IMAGE_TYPES.includes(fileType) || ALLOWED_IMAGE_EXTENSIONS.includes(ext);

    if (!isValidFormat) {
      toast.error("Please select a valid image file (JPG, JPEG, PNG, or WEBP)");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error("Image file size should be less than 5MB");
      e.target.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedImageFile(file);
    setImagePreview(objectUrl);
    setImagePreviewError(false);
    const imageRefPath = `/images/products/${file.name}`;
    setProductImage(imageRefPath);

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        saveProductImageCache(imageRefPath, reader.result);
        saveProductImageCache(file.name, reader.result);
      }
    };
    reader.readAsDataURL(file);

    toast.success("Image selected");
  };

  const handleImageUrlChange = (url: string) => {
    setSelectedImageFile(null);
    setProductImage(url);
    setImagePreview(url.trim() ? url.trim() : null);
    setImagePreviewError(false);
  };

  const handleRemoveImage = () => {
    setSelectedImageFile(null);
    setProductImage("");
    setImagePreview(null);
    setImagePreviewError(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      toast.error("Product name is required");
      return;
    }

    setIsSubmitting(true);
    try {
      let resolvedImagePath = productImage.trim();
      if (selectedImageFile) {
        const uploadedPath = await productService.uploadImage(selectedImageFile);
        if (uploadedPath) {
          resolvedImagePath = uploadedPath;
          setProductImage(uploadedPath);
        }
      }

      const enteredUom = defaultUom.trim() || "Nos";
      const matchedUom = uoms.find(
        (u) =>
          u.name.trim().toLowerCase() === enteredUom.toLowerCase() ||
          (u.code && u.code.trim().toLowerCase() === enteredUom.toLowerCase()),
      );
      const uomId = matchedUom ? matchedUom.id : resolveUomId(enteredUom);

      const payload: Partial<Product> = {
        itemCode: itemCode.trim() || undefined,
        productName: productName.trim(),
        productCategoryId:
          productCategoryId !== "" ? Number(productCategoryId) : null,
        brand: brand.trim() || undefined,
        model: model.trim() || null,
        size: size.trim() || null,
        specification: specification.trim() || undefined,
        hsnCode: hsnCode.trim() || null,
        purchaseRate:
          purchaseRate !== "" && !isNaN(Number(purchaseRate))
            ? Number(purchaseRate)
            : null,
        profitPercentage:
          profitPercentage !== "" && !isNaN(Number(profitPercentage))
            ? Number(profitPercentage)
            : null,
        stock:
          stock !== "" && !isNaN(Number(stock))
            ? Math.round(Number(stock))
            : null,
        trackStock,
        minStock:
          minStock !== "" && !isNaN(Number(minStock))
            ? Math.round(Number(minStock))
            : null,
        standardRate: Number(standardRate) || 0,
        gstRate: Number(gstRate) || 0,
        unitOfMeasurementId: uomId,
        unitName: enteredUom,
        uom: enteredUom,
        isActive: true,
        isDeleted: false,
      };

      if (editingProduct) {
        const imgToSend = resolvedImagePath;
        await productService.update(editingProduct.productId, {
          ...payload,
          productId: editingProduct.productId,
          productImage: imgToSend,
          productImagePath: imgToSend,
          imageUrl: imgToSend,
        });

        saveProductUom(editingProduct.productId, enteredUom);
        if (payload.itemCode) saveProductUom(payload.itemCode, enteredUom);
        saveProductUom(payload.productName || editingProduct.productName, enteredUom);

        const metaToSave = {
          uom: enteredUom,
          purchaseRate: payload.purchaseRate,
          profitPercentage: payload.profitPercentage,
          stock: payload.stock,
        };
        saveProductMeta(editingProduct.productId, metaToSave);
        if (payload.itemCode) saveProductMeta(payload.itemCode, metaToSave);
        saveProductMeta(payload.productName || editingProduct.productName, metaToSave);

        const updatedProd: Product = {
          ...editingProduct,
          ...payload,
          productImage: imgToSend,
          productImagePath: imgToSend,
          imageUrl: imgToSend,
          productName: payload.productName || editingProduct.productName,
          standardRate: payload.standardRate ?? 0,
          gstRate: payload.gstRate ?? 18,
          isActive: true,
          isDeleted: false,
        };

        window.dispatchEvent(
          new CustomEvent("isquare_product_updated", {
            detail: {
              productId: editingProduct.productId,
              itemCode: payload.itemCode,
              productName: payload.productName,
              specification: payload.specification || "",
              unitName: enteredUom,
              uom: enteredUom,
              unitOfMeasurementId: uomId,
              purchaseRate: payload.purchaseRate,
              profitPercentage: payload.profitPercentage,
              stock: payload.stock,
            },
          })
        );

        toast.success(`Product '${productName}' updated`);
        onSuccess(updatedProd);
      } else {
        const imgToSend = resolvedImagePath || undefined;
        const created = await productService.create({
          ...payload,
          productImage: imgToSend,
          productImagePath: imgToSend,
        });

        const createdId = created?.productId;
        const metaToSave = {
          uom: enteredUom,
          purchaseRate: payload.purchaseRate,
          profitPercentage: payload.profitPercentage,
          stock: payload.stock,
        };
        if (createdId) {
          saveProductUom(createdId, enteredUom);
          saveProductMeta(createdId, metaToSave);
        }
        if (payload.itemCode) {
          saveProductUom(payload.itemCode, enteredUom);
          saveProductMeta(payload.itemCode, metaToSave);
        }
        if (payload.productName) {
          saveProductUom(payload.productName, enteredUom);
          saveProductMeta(payload.productName, metaToSave);
        }

        window.dispatchEvent(
          new CustomEvent("isquare_product_updated", {
            detail: {
              productId: createdId,
              itemCode: payload.itemCode,
              productName: payload.productName,
              specification: payload.specification || "",
              unitName: enteredUom,
              uom: enteredUom,
              unitOfMeasurementId: uomId,
              purchaseRate: payload.purchaseRate,
              profitPercentage: payload.profitPercentage,
              stock: payload.stock,
            },
          })
        );

        toast.success(`Product '${productName}' created`);
        onSuccess(created);
      }

      onClose();
    } catch (err: any) {
      const msg =
        getApiErrorMessage(err?.response?.data) ||
        err?.message ||
        "Failed to save product to database";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl border border-gray-200 overflow-hidden space-y-0">
        {/* Modal Header */}
        <div className="bg-[#FF7900] px-6 py-4 flex items-center justify-between text-white sticky top-0 z-10">
          <h3 className="text-base font-bold text-white">
            {editingProduct ? "Edit Product Master" : "Add New Product"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Item Code
              </label>
              <input
                type="text"
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                placeholder="e.g. PRD-01"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Brand / Manufacturer
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Siemens"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>
          </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Product Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. CNC Spindle Motor 5kW"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs font-medium"
              />
            </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Sector
              </label>
              <select
                value={selectedSectorId}
                onChange={(e) => {
                  const nextSector = e.target.value ? Number(e.target.value) : "";
                  setSelectedSectorId(nextSector);
                  if (nextSector !== "" && productCategoryId !== "") {
                    const currentCat = categories.find(
                      (c) => c.productCategoryId === productCategoryId,
                    );
                    if (currentCat && currentCat.sectorId !== nextSector) {
                      setProductCategoryId("");
                    }
                  }
                }}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              >
                <option value="">All Sectors</option>
                {sectors.map((s) => (
                  <option key={s.sectorId} value={s.sectorId}>
                    {s.sectorName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Category
              </label>
              <select
                value={productCategoryId}
                onChange={(e) =>
                  setProductCategoryId(e.target.value ? Number(e.target.value) : "")
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              >
                <option value="">Select Category</option>
                {(selectedSectorId === ""
                  ? categories
                  : categories.filter((c) => c.sectorId === selectedSectorId)
                ).map((c) => (
                  <option key={c.productCategoryId} value={c.productCategoryId}>
                    {c.productCategoryName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Model
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. SH-500"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Size
              </label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="e.g. L / 9 / 50mm"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
              Technical Specification
            </label>
            <textarea
              ref={modalSpecRef}
              rows={3}
              value={specification}
              onChange={(e) => setSpecification(e.target.value)}
              placeholder="Detailed parameters, voltage, RPM, mounting details"
              className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
            />
          </div>

          {/* Product Image Field */}
          <div>
            <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
              Product Image
            </label>
            <div className="flex items-start gap-3 p-3 bg-gray-50/80 border border-gray-200 rounded-xl">
              {/* Image Preview Box */}
              <div className="relative w-16 h-16 rounded-lg bg-white border border-gray-200 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                {(() => {
                  const displayPreview = resolveImageUrl(imagePreview) || imagePreview;
                  return displayPreview && !imagePreviewError ? (
                    <img
                      src={displayPreview}
                      alt="Product Preview"
                      className="w-full h-full object-contain p-0.5"
                      onError={() => setImagePreviewError(true)}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-gray-400">
                      <ImageIcon size={22} />
                      <span className="text-[9px] mt-0.5">No image</span>
                    </div>
                  );
                })()}
              </div>

              {/* File Selection and URL Controls */}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={handleImageFileChange}
                    className="hidden"
                    id="product-modal-image-file-input"
                  />
                  <label
                    htmlFor="product-modal-image-file-input"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#00234a] bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer shadow-2xs transition"
                  >
                    <Upload size={13} className="text-[#FF7900]" />
                    <span>{imagePreview ? "Replace Image" : "Choose Image"}</span>
                  </label>

                  {imagePreview && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                      title="Remove Image"
                    >
                      <X size={13} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={productImage}
                  onChange={(e) => handleImageUrlChange(e.target.value)}
                  placeholder="Or enter image URL / path (e.g. /images/...)"
                  className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-sm text-gray-700 transition focus:border-[#FF7900] focus:outline-none focus:ring-1 focus:ring-[#FF7900]"
                />

                <p className="text-[10px] text-gray-500">
                  Supports JPG, JPEG, PNG, WEBP (Max: 5MB)
                </p>
              </div>
            </div>
          </div>

          {/* Row: HSN Code & Default UOM (2 Columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                HSN/SAC Code
              </label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="e.g. 8466"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Default UOM
              </label>
              <select
                value={defaultUom}
                onChange={(e) => setDefaultUom(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              >
                {defaultUom &&
                  !uoms.some(
                    (u) => u.name.trim().toLowerCase() === defaultUom.trim().toLowerCase(),
                  ) && <option value={defaultUom}>{defaultUom}</option>}
                {uoms.map((u) => (
                  <option key={u.id} value={u.name}>
                    {u.code ? `${u.name} (${u.code})` : u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row: Standard Rate & GST Rate (2 Columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Standard Rate (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={standardRate}
                onChange={(e) => {
                  const newStd = parseFloat(e.target.value) || 0;
                  setStandardRate(newStd);
                  const pRate = parseFloat(String(purchaseRate)) || 0;
                  if (pRate > 0 && newStd > 0) {
                    setProfitPercentage(parseFloat((((newStd - pRate) / pRate) * 100).toFixed(1)));
                  }
                }}
                placeholder="e.g. 25000"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 text-right font-medium transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                GST Rate (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={gstRate}
                onChange={(e) => setGstRate(parseFloat(e.target.value) || 0)}
                placeholder="e.g. 18"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 text-center font-medium transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>
          </div>

          {/* Row: Commercial & Stock fields (Purchase Rate, Profit %, Stock Quantity) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Purchase Rate (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={purchaseRate}
                onChange={(e) => {
                  const newP = e.target.value;
                  setPurchaseRate(newP);
                  const pRate = parseFloat(newP) || 0;
                  const sRate = parseFloat(String(standardRate)) || 0;
                  if (pRate > 0 && sRate > 0) {
                    setProfitPercentage(parseFloat((((sRate - pRate) / pRate) * 100).toFixed(1)));
                  }
                }}
                placeholder="e.g. 175"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 text-right font-medium transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Profit %
              </label>
              <input
                type="number"
                step="any"
                value={profitPercentage}
                onChange={(e) => setProfitPercentage(e.target.value)}
                placeholder="e.g. 1.7"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 text-center font-medium transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Stock Quantity
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="e.g. 50"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 text-center font-medium transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>
          </div>

          {/* Row: Inventory Settings (Min Stock Alert & Track Stock) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Min Stock (Alert Limit)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                placeholder="e.g. 5"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 text-center font-medium transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>
            <label className="inline-flex items-center gap-2.5 rounded-lg border border-gray-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-[#00234a] cursor-pointer">
              <input
                type="checkbox"
                checked={trackStock}
                onChange={(e) => setTrackStock(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-[#FF7900] accent-[#FF7900]"
              />
              <span>Track Inventory Stock</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-xs transition hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00234a] hover:bg-[#FF7900] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Saving..." : editingProduct ? "Update Product" : "Save Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
};

export default AddProductModal;

"use client";

import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  FilePdfOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Col,
  Form,
  Image,
  Input,
  InputNumber,
  Row,
  Space,
  Switch,
  Tooltip,
  Typography,
  Upload,
  Select,
} from "antd";
import { useMemo, useState } from "react";
import type { FormInstance, FormListFieldData } from "antd";
import type { ReactNode } from "react";
import { RichTextEditor } from "@/components/rich-text-editor";
import { PageHeaderActionsPortal } from "@/components/page-header-actions";
import {
  applyDestinationCategoryAssignments,
  resolveTourDestinationCategoryIds,
} from "@/lib/tour-destination-categories";
import type { DestinationCategory } from "@/lib/destination-categories";
import { destinationCategorySeeds } from "@/lib/destination-categories";
import { validateInlineImageFile } from "@/lib/inline-image-upload";
import {
  ADMISSION_PRICE_FIELDS,
  createAdmissionPriceRow,
  fromAdmissionPriceFormRows,
  toAdmissionPriceFormRows,
} from "@/lib/admission-prices";
import type { AdmissionPriceField } from "@/lib/admission-prices";
import {
  EXPLORE_MONTH_KEYS,
  EXPLORE_MONTH_LABELS,
} from "@/lib/explore-by-month";
import { createTourDeparture } from "@/lib/tour-departures";
import type { TourRecord } from "@/types/cms";
import type { TourDepartureStatus } from "@/types/tour-departure";

type TourEditorProps = {
  tour: TourRecord;
  destinationCategories?: DestinationCategory[];
  onCancel: () => void;
  onUpdate: (tour: TourRecord) => void;
  onImageUpload: (file: File) => Promise<string>;
};

const TOUR_EDITOR_FORM_ID = "cms-tour-editor-form";

const statusOptions = [
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "unpublished", label: "Unpublished" },
];

const exploreMonthOptions = [
  { value: "", label: "Not shown" },
  ...EXPLORE_MONTH_KEYS.map((value) => ({
    value,
    label: EXPLORE_MONTH_LABELS[value],
  })),
];

const departureStatusOptions: { value: TourDepartureStatus; label: string }[] = [
  { value: "accepting", label: "Accepting bookings" },
  { value: "limited", label: "Limited seats" },
  { value: "soldOut", label: "Sold out" },
  { value: "upcoming", label: "Coming soon" },
  { value: "inquiry", label: "Inquiries welcome" },
];

const requiredRules = {
  title: [{ required: true, whitespace: true, message: "Enter an English title" }],
  slug: [{ required: true, whitespace: true, message: "Enter a slug" }],
  duration: [{ required: true, whitespace: true, message: "Enter an English duration" }],
};

const admissionPriceColumns: ReadonlyArray<{
  field: AdmissionPriceField;
  label: string;
}> = [
  { field: "infantPriceCents", label: "Infant (0–3)" },
  { field: "childPriceCents", label: "Child (4–13)" },
  { field: "youthPriceCents", label: "Youth (14–17)" },
  { field: "adultPriceCents", label: "Adult (18–64)" },
  { field: "seniorPriceCents", label: "Senior (65+)" },
];

function defaultTicketTypes(category: "activity" | "meal" | "service_fee") {
  const labels = category === "activity"
    ? [["adult", "Adult", "成人"], ["child", "Child", "儿童"]]
    : [["adult", "Adult", "成人"], ["child", "Child", "儿童"], ["senior", "Senior", "长者"]];
  return labels.map(([id, label, localizedLabel]) => ({ id, label, localizedLabel, priceCents: 0 }));
}

export function TourEditor({
  tour,
  destinationCategories = destinationCategorySeeds,
  onCancel,
  onUpdate,
  onImageUpload,
}: TourEditorProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<TourRecord>();
  const hotSaleEnabled = Form.useWatch("specialDeals", form);
  const departureSchedule = Form.useWatch("departureSchedule", form) as
    | TourRecord["departureSchedule"]
    | undefined;
  const [imagePreview, setImagePreview] = useState(tour.image || "/file.svg");
  const [pdfFileName, setPdfFileName] = useState(tour.pdfFileName);
  const [galleryImages, setGalleryImages] = useState(() =>
    tour.galleryImages.split(/\r?\n/).map((url) => url.trim()).filter(Boolean),
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingGalleryCount, setUploadingGalleryCount] = useState(0);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const initialValues = useMemo(
    () => ({
      ...tour,
      hideRoomSelection: tour.hideRoomSelection ?? false,
      admissionPrices: toAdmissionPriceFormRows(tour.admissionPrices ?? []),
      addOns: (tour.addOns ?? []).map((item) => ({
        ...item,
        ticketTypes: item.ticketTypes.map((ticket) => ({
          ...ticket,
          priceCents: (typeof ticket.priceCents === "number" ? ticket.priceCents : Number(ticket.priceCents)) / 100,
        })),
      })),
      destinationCategoryIds: resolveTourDestinationCategoryIds(tour),
    }),
    [tour],
  );

  async function handleImageSelection(file: File) {
    const validation = validateInlineImageFile(file);
    if (!validation.ok) {
      message.error(validation.error);
      return;
    }

    setUploadingImage(true);
    try {
      const url = await onImageUpload(file);
      setImagePreview(url);
      form.setFieldValue("image", url);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Tour image upload failed");
    } finally {
      setUploadingImage(false);
    }
  }

  function removeImage() {
    setImagePreview("/file.svg");
    form.setFieldValue("image", "");
  }

  async function handleGallerySelection(file: File) {
    const validation = validateInlineImageFile(file);
    if (!validation.ok) {
      message.error(validation.error);
      return;
    }

    setUploadingGalleryCount((count) => count + 1);
    try {
      const url = await onImageUpload(file);
      setGalleryImages((current) => (current.includes(url) ? current : [...current, url]));
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Gallery image upload failed");
    } finally {
      setUploadingGalleryCount((count) => count - 1);
    }
  }

  function removeGalleryImage(url: string) {
    setGalleryImages((current) => current.filter((image) => image !== url));
  }

  function moveGalleryImage(index: number, offset: -1 | 1) {
    setGalleryImages((current) => {
      const nextIndex = index + offset;
      if (nextIndex < 0 || nextIndex >= current.length) return current;

      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  async function handlePdfSelection(file: File) {
    if (!file.type.toLocaleLowerCase("en").includes("pdf") && !file.name.toLowerCase().endsWith(".pdf")) {
      message.error("Select a PDF file");
      return Upload.LIST_IGNORE;
    }
    if (file.size > 20 * 1024 * 1024) {
      message.error("PDF must be 20 MB or smaller");
      return Upload.LIST_IGNORE;
    }

    const previousPdfFileName = pdfFileName;
    setPdfFileName(file.name);
    setUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.set("slug", tour.slug);
      formData.set("kind", "pdf");
      formData.set("file", file);
      const response = await fetch("/api/admin/tours/upload", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || typeof payload.url !== "string" || !payload.url.trim()) {
        throw new Error(payload.error ?? "Tour PDF upload failed");
      }
      setPdfFileName(payload.url);
      message.success("PDF uploaded");
    } catch (error) {
      setPdfFileName(previousPdfFileName);
      message.error(error instanceof Error ? error.message : "Tour PDF upload failed");
    } finally {
      setUploadingPdf(false);
    }
    return Upload.LIST_IGNORE;
  }

  function removePdf() {
    setPdfFileName("");
  }

  function handleFinish(values: TourRecord) {
    const addOns = (values.addOns ?? []).map((item) => ({
      ...item,
      description: item.description?.trim() ?? "",
      localizedDescription: item.localizedDescription?.trim() ?? "",
      ticketTypes: item.ticketTypes.map((ticket) => ({
        ...ticket,
        priceCents: Math.round(Number(ticket.priceCents) * 100),
      })),
    }));
    const merged: TourRecord = {
      ...tour,
      ...values,
      admissionPrices: fromAdmissionPriceFormRows(values.admissionPrices ?? []),
      addOns,
      pdfFileName,
      galleryImages: galleryImages.join("\n"),
      essentials: {
        ...tour.essentials,
        ...values.essentials,
      },
      fares: {
        ...tour.fares,
        ...values.fares,
      },
      destinationCategoryIds:
        values.destinationCategoryIds ?? tour.destinationCategoryIds ?? [],
      travelNewsPackage: Boolean(values.exploreMonth),
    };
    onUpdate(applyDestinationCategoryAssignments(merged, destinationCategories));
  }

  return (
    <div className="cms-tour-editor">
      <PageHeaderActionsPortal>
        <div className="cms-tour-editor-actions">
          <Button onClick={onCancel}>Cancel</Button>
          <Button
            type="primary"
            htmlType="submit"
            form={TOUR_EDITOR_FORM_ID}
            className="cms-primary-action"
          >
            Update
          </Button>
        </div>
      </PageHeaderActionsPortal>

      <Form<TourRecord>
        className="cms-tour-editor-form"
        id={TOUR_EDITOR_FORM_ID}
        form={form}
        layout="vertical"
        initialValues={initialValues}
        requiredMark="optional"
        onFinish={handleFinish}
      >
        <Form.Item name="image" hidden>
          <Input />
        </Form.Item>
        <Form.Item name="region" hidden>
          <Input />
        </Form.Item>
        <Form.Item name="destinationCategoryIds" hidden>
          <Select mode="multiple" options={[]} />
        </Form.Item>
        <Form.Item name="busTourPackage" valuePropName="checked" hidden>
          <Switch />
        </Form.Item>
        <Form.Item name="vacationPackage" valuePropName="checked" hidden>
          <Switch />
        </Form.Item>

        <EditorSection title="Tour information">
          <Row gutter={[16, 0]}>
            <Col xs={24} lg={12}>
              <Form.Item name="title" label="Title (English)" rules={requiredRules.title}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedTitle" label="Title (Chinese)">
                <Input lang="zh-CN" inputMode="text" className="font-zh" />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="slug" label="Slug (URL identifier)" rules={requiredRules.slug}>
                <Input readOnly />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="code" label="Tour code">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="subregion" label="Package subregion">
                <Input />
              </Form.Item>
            </Col>
          </Row>
        </EditorSection>

        <EditorSection title="Activities, meals & service fees">
          <Form.List name="addOns">
            {(items, { add, remove }) => <>
              {items.map(({ key, name, ...restField }) => <div key={key} style={{ borderBottom: "1px solid #eee", paddingBottom: 16, marginBottom: 16 }}>
                <Row gutter={[12, 0]}>
                  <Col xs={24} md={6}><Form.Item {...restField} name={[name, "name"]} label="Name (English)" rules={[{ required: true }]}><Input /></Form.Item></Col>
                  <Col xs={24} md={6}><Form.Item {...restField} name={[name, "description"]} label="Details (English)"><Input /></Form.Item></Col>
                  <Col xs={24} md={6}><Form.Item {...restField} name={[name, "localizedName"]} label="Name (Chinese)"><Input /></Form.Item></Col>
                  <Col xs={24} md={6}><Form.Item {...restField} name={[name, "localizedDescription"]} label="Details (Chinese)"><Input /></Form.Item></Col>
                  <Col xs={12} md={6}><Form.Item {...restField} name={[name, "category"]} label="Category"><Select onChange={(category) => { const current = form.getFieldValue(["addOns", name, "ticketTypes"]); if (!Array.isArray(current) || current.length === 0) form.setFieldValue(["addOns", name, "ticketTypes"], defaultTicketTypes(category)); }} options={[{ value: "activity", label: "Activity" }, { value: "meal", label: "Meal" }, { value: "service_fee", label: "Service fee" }]} /></Form.Item></Col>
                  <Col xs={12} md={6}><Form.Item {...restField} name={[name, "required"]} label="Mandatory" valuePropName="checked"><Switch /></Form.Item></Col>
                </Row>
                <Form.List name={[name, "ticketTypes"]}>
                  {(ticketItems, ticketOps) => <>{ticketItems.map(({ key: ticketKey, name: ticketName, ...ticketRest }) => <Row gutter={[12, 0]} key={ticketKey}>
                    <Col xs={24} md={7}><Form.Item {...ticketRest} name={[ticketName, "label"]} label="Ticket type" rules={[{ required: true }]}><Input /></Form.Item></Col>
                    <Col xs={24} md={7}><Form.Item {...ticketRest} name={[ticketName, "localizedLabel"]} label="Chinese label"><Input /></Form.Item></Col>
                    <Col xs={18} md={7}><Form.Item {...ticketRest} name={[ticketName, "priceCents"]} label="Tax-included price (CAD)" rules={[{ required: true, type: "number", min: 0 }]}><InputNumber min={0} precision={2} step={0.01} style={{ width: "100%" }} /></Form.Item></Col>
                    <Col xs={6} md={3}><Button danger icon={<DeleteOutlined />} onClick={() => ticketOps.remove(ticketName)} /></Col>
                  </Row>)}<Button type="dashed" onClick={() => ticketOps.add({ id: `ticket-${Date.now()}`, label: "Adult", localizedLabel: "成人", priceCents: 0 })}>Add ticket type</Button></>}
                </Form.List>
                <Button danger type="link" icon={<DeleteOutlined />} onClick={() => remove(name)}>Remove item</Button>
              </div>)}
              <Button type="dashed" onClick={() => add({ id: `addon-${Date.now()}`, name: "", localizedName: "", description: "", localizedDescription: "", category: "activity", icon: "ticket", required: false, ticketTypes: defaultTicketTypes("activity") })}>Add sellable item</Button>
            </>}
          </Form.List>
        </EditorSection>

        <EditorSection title="Schedule and highlights">
          {tour.departureSchedule === undefined && (tour.departures || tour.localizedDepartures) ? (
            <Alert
              className="cms-tour-editor-legacy-departures"
              type="info"
              showIcon
              message="Legacy departure dates need migration"
              description={
                <div className="cms-tour-editor-legacy-departure-content">
                  <p>
                    The existing dates remain published until you add complete dates below.
                    Create structured rows with the date picker to manage availability.
                  </p>
                  {tour.departures ? (
                    <div>
                      <strong>Stored English departures</strong>
                      <pre className="cms-tour-editor-legacy-value">{tour.departures}</pre>
                    </div>
                  ) : null}
                  {tour.localizedDepartures ? (
                    <div>
                      <strong>Stored Chinese departures</strong>
                      <pre className="cms-tour-editor-legacy-value">{tour.localizedDepartures}</pre>
                    </div>
                  ) : null}
                </div>
              }
            />
          ) : null}
          <Form.List name="departureSchedule">
            {(fields, { add, remove }) => (
              <div className="cms-tour-departure-list">
                {fields.map((field) => (
                  <DepartureEditorRow
                    field={field}
                    form={form}
                    key={field.key}
                    onRemove={() => remove(field.name)}
                    status={departureSchedule?.[field.name]?.status}
                  />
                ))}
                <Button
                  type="dashed"
                  onClick={() => add(createTourDeparture(`departure-${Date.now()}`))}
                >
                  Add departure
                </Button>
              </div>
            )}
          </Form.List>
          <Row gutter={[16, 0]}>
            <Col xs={24} lg={12}>
              <Form.Item name="highlights" label="Highlights (English)">
                <Input.TextArea rows={4} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedHighlights" label="Highlights (Chinese)">
                <Input.TextArea rows={4} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="duration" label="Duration (English)" rules={requiredRules.duration}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedDuration" label="Duration (Chinese)">
                <Input />
              </Form.Item>
            </Col>
          </Row>
        </EditorSection>

        <EditorSection title="Trip essentials">
          <Row gutter={[16, 0]}>
            <Col xs={24} lg={12}>
              <Form.Item name="departureCity" label="Departure city (English)">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedDepartureCity" label="Departure city (Chinese)">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                name={["essentials", "departureDateText"]}
                label="Departure dates (English)"
                extra='Leave blank to show "Contact for dates".'
              >
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                name={["essentials", "localizedDepartureDateText"]}
                label="Departure dates (Chinese)"
                extra='留空则显示“联系我们了解日期”。'
              >
                <Input.TextArea rows={3} lang="zh-CN" className="font-zh" />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name={["essentials", "departureTime"]} label="Departure time">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12} />
            <Col xs={24} lg={12}>
              <Form.Item name={["essentials", "meetingPlace"]} label="Meeting place (English)">
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                name={["essentials", "localizedMeetingPlace"]}
                label="Meeting place (Chinese)"
              >
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name={["essentials", "hotels"]} label="Hotels (English)">
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                name={["essentials", "localizedHotels"]}
                label="Hotels (Chinese)"
              >
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                name={["essentials", "escortedCoach"]}
                label="Escorted coach (English)"
              >
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                name={["essentials", "localizedEscortedCoach"]}
                label="Escorted coach (Chinese)"
              >
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
          </Row>
        </EditorSection>

        <EditorSection title="Pricing">
          <Row gutter={[16, 0]} className="cms-tour-editor-price-grid">
            <PriceField name="child" label="Child" />
            <PriceField name="single" label="Single" />
            <PriceField name="double" label="Double" />
            <PriceField name="triple" label="Triple" />
            <PriceField name="quad" label="Quad" />
            <Col xs={24} sm={12} lg={8} xl={4}>
              <Form.Item
                name="hideRoomSelection"
                label="Hide room selection"
                valuePropName="checked"
                tooltip="Enable for day tours that do not require guests to choose rooms."
              >
                <Switch checkedChildren="Yes" unCheckedChildren="No" />
              </Form.Item>
            </Col>
          </Row>
          <Typography.Text type="secondary">
            Room choices use the Single, Double, Triple, and Quad prices above as per-person tour fares.
          </Typography.Text>
        </EditorSection>

        <EditorSection title="Tour descriptions">
          <Form.Item name="description" label="Description (English)">
            <RichTextEditor />
          </Form.Item>
          <Form.Item name="localizedDescription" label="Description (Chinese)">
            <RichTextEditor />
          </Form.Item>
        </EditorSection>

        <EditorSection title="Policies and exclusions">
          <Row gutter={[16, 0]}>
            <Col xs={24} lg={12}>
              <Form.Item name="admissions" label="Admissions (English)">
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedAdmissions" label="Admissions (Chinese)">
                <Input.TextArea rows={3} />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.List name="admissionPrices"
                rules={[{
                  validator: async (_, rows: Array<Record<string, unknown>> = []) => {
                    const hasEmptyPriceRow = rows.some((row) =>
                      !ADMISSION_PRICE_FIELDS.some(
                        (field) => row?.[field] !== null && row?.[field] !== undefined,
                      ),
                    );
                    if (hasEmptyPriceRow) {
                      throw new Error("Enter at least one price for every attraction or activity");
                    }
                  },
                }]}
              >
                {(fields, admissionPriceOps, { errors }) => (
                  <div className="cms-admission-price-editor">
                    <div className="cms-admission-price-scroll" tabIndex={0}>
                      <table className="cms-admission-price-table">
                        <thead>
                          <tr>
                            <th scope="col">Name (English)</th>
                            <th scope="col">Name (Chinese)</th>
                            {admissionPriceColumns.map((column) => (
                              <th scope="col" key={column.field}>{column.label}</th>
                            ))}
                            <th scope="col"><span className="sr-only">Actions</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {fields.map(({ key, name }) => (
                            <tr key={key}>
                              <td>
                                <Form.Item name={[name, "id"]} hidden><Input /></Form.Item>
                                <Form.Item
                                  name={[name, "name"]}
                                  rules={[{ required: true, whitespace: true, message: "Enter an English name" }]}
                                >
                                  <Input aria-label="Attraction name (English)" />
                                </Form.Item>
                              </td>
                              <td>
                                <Form.Item
                                  name={[name, "localizedName"]}
                                  rules={[{ required: true, whitespace: true, message: "Enter a Chinese name" }]}
                                >
                                  <Input
                                    aria-label="Attraction name (Chinese)"
                                    lang="zh-CN"
                                    className="font-zh"
                                  />
                                </Form.Item>
                              </td>
                              {admissionPriceColumns.map((column) => (
                                <td key={column.field}>
                                  <Form.Item
                                    name={[name, column.field]}
                                    rules={[{ type: "number", min: 0, message: "Enter a valid CAD price" }]}
                                  >
                                    <InputNumber
                                      aria-label={`${column.label} price in CAD`}
                                      min={0}
                                      precision={2}
                                      step={0.01}
                                      prefix="$"
                                    />
                                  </Form.Item>
                                </td>
                              ))}
                              <td>
                                <Button
                                  danger
                                  aria-label="Remove admission item"
                                  icon={<DeleteOutlined />}
                                  onClick={() => admissionPriceOps.remove(name)}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <Form.ErrorList errors={errors} />
                    <Button
                      type="dashed"
                      onClick={() => admissionPriceOps.add(
                        createAdmissionPriceRow(`admission-${Date.now()}`),
                      )}
                    >
                      Add attraction / activity
                    </Button>
                  </div>
                )}
              </Form.List>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="cancellation" label="Cancellation (English)">
                <Input.TextArea rows={5} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedCancellation" label="Cancellation (Chinese)">
                <Input.TextArea rows={5} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="importantNotice" label="Important notice (English)">
                <Input.TextArea rows={5} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                name="localizedImportantNotice"
                label="Important notice (Chinese)"
              >
                <Input.TextArea rows={5} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="included" label="Included (English)">
                <Input.TextArea rows={4} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedIncluded" label="Included (Chinese)">
                <Input.TextArea rows={4} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="notIncluded" label="Not included (English)">
                <Input.TextArea rows={4} />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item name="localizedNotIncluded" label="Not included (Chinese)">
                <Input.TextArea rows={4} />
              </Form.Item>
            </Col>
          </Row>
        </EditorSection>

        <EditorSection title="Media and PDF">
          <Row gutter={[24, 16]} align="top" className="cms-tour-editor-media-grid">
            <Col xs={24} lg={10}>
              <Typography.Text className="cms-tour-editor-field-label">Tour image</Typography.Text>
              <div className="cms-tour-editor-image-preview">
                <Image
                  src={imagePreview}
                  fallback="/file.svg"
                  alt={`${tour.title} preview`}
                  preview={false}
                />
              </div>
              <Space wrap>
                <Upload
                  accept="image/*"
                  showUploadList={false}
                  disabled={uploadingImage}
                  beforeUpload={(file) => {
                    void handleImageSelection(file);
                    return Upload.LIST_IGNORE;
                  }}
                >
                  <Button icon={<UploadOutlined />} loading={uploadingImage}>
                    Upload image
                  </Button>
                </Upload>
                <Button
                  icon={<DeleteOutlined />}
                  disabled={uploadingImage}
                  onClick={removeImage}
                >
                  Remove image
                </Button>
              </Space>
              <div className="cms-tour-editor-gallery">
                <Typography.Text className="cms-tour-editor-field-label">Gallery images</Typography.Text>
                <Upload
                  accept="image/*"
                  multiple
                  showUploadList={false}
                  disabled={uploadingGalleryCount > 0}
                  beforeUpload={(file) => {
                    void handleGallerySelection(file);
                    return Upload.LIST_IGNORE;
                  }}
                >
                  <Button icon={<UploadOutlined />} loading={uploadingGalleryCount > 0}>
                    Upload gallery images
                  </Button>
                </Upload>
                {galleryImages.length > 0 ? (
                  <div className="cms-tour-editor-gallery-grid">
                    {galleryImages.map((url, index) => (
                      <div key={url} className="cms-tour-editor-gallery-item">
                        <Image src={url} alt={`Gallery image ${index + 1}`} preview={false} />
                        <div className="cms-tour-editor-gallery-actions">
                          <Tooltip title="Move earlier">
                            <Button
                              aria-label="Move image earlier"
                              disabled={index === 0}
                              icon={<ArrowUpOutlined />}
                              onClick={() => moveGalleryImage(index, -1)}
                              size="small"
                            />
                          </Tooltip>
                          <Tooltip title="Move later">
                            <Button
                              aria-label="Move image later"
                              disabled={index === galleryImages.length - 1}
                              icon={<ArrowDownOutlined />}
                              onClick={() => moveGalleryImage(index, 1)}
                              size="small"
                            />
                          </Tooltip>
                          <Tooltip title="Remove image">
                            <Button
                              aria-label="Remove gallery image"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() => removeGalleryImage(url)}
                              size="small"
                            />
                          </Tooltip>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </Col>
            <Col xs={24} lg={14}>
              <Row gutter={[16, 0]}>
                <Col xs={24} md={12}>
                  <Form.Item name="pdfTitle" label="PDF title (English)">
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item name="localizedPdfTitle" label="PDF title (Chinese)">
                    <Input />
                  </Form.Item>
                </Col>
              </Row>
              <Typography.Text className="cms-tour-editor-field-label">Tour PDF</Typography.Text>
              <div className="cms-tour-editor-file-row">
                <FilePdfOutlined />
                <Typography.Text ellipsis title={pdfFileName || "No PDF selected"}>
                  {pdfFileName || "No PDF selected"}
                </Typography.Text>
              </div>
              <Space wrap>
                <Upload
                  accept="application/pdf,.pdf"
                  showUploadList={false}
                  beforeUpload={(file) => {
                    void handlePdfSelection(file);
                    return Upload.LIST_IGNORE;
                  }}
                >
                  <Button icon={<UploadOutlined />} loading={uploadingPdf}>
                    Upload PDF
                  </Button>
                </Upload>
                <Button
                  icon={<DeleteOutlined />}
                  disabled={!pdfFileName || uploadingPdf}
                  onClick={removePdf}
                >
                  Remove PDF
                </Button>
              </Space>
            </Col>
          </Row>
        </EditorSection>

        <EditorSection title="Publishing and categories">
          <Row gutter={[16, 8]} className="cms-tour-editor-publishing-grid">
            <ToggleField
              name="specialOffer"
              label="Our Top Picks"
              tooltip="Show this tour on the homepage. Also editable in Homepage → Our Top Picks."
            />
            <ToggleField
              name="specialDeals"
              label="Hot sale"
              tooltip="Also editable in Homepage → Hot Sales."
            />
            <Col xs={24} md={12} lg={8}>
              <Form.Item
                name="exploreMonth"
                label="Explore by Month"
                tooltip="Also editable in Homepage → Explore by Month. One month per tour."
              >
                <Select options={exploreMonthOptions} />
              </Form.Item>
            </Col>
            {hotSaleEnabled ? (
              <>
                <Col xs={24} md={12} lg={8}>
                  <Form.Item
                    name="salePrice"
                    label="Discounted price (CAD)"
                    tooltip="Optional for description-only offers. The original price comes from the Quad fare above."
                  >
                    <Input placeholder="e.g. 599" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12} lg={8}>
                  <Form.Item name="hotSaleDescription" label="Offer description (English)">
                    <Input placeholder="e.g. 3rd & 4th guests 50% off" maxLength={160} />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12} lg={8}>
                  <Form.Item
                    name="localizedHotSaleDescription"
                    label="Offer description (Chinese)"
                  >
                    <Input placeholder="例如：第三、四人半价" maxLength={160} />
                  </Form.Item>
                </Col>
              </>
            ) : null}
            <Col span={24}>
              <Typography.Text type="secondary">
                Where to Go — linked to Destination names (rename there and labels update here)
              </Typography.Text>
            </Col>
            <DestinationCategoryToggles categories={destinationCategories} />
            <Col xs={24} md={12} lg={8} className="cms-tour-editor-publishing-controls">
              <Form.Item name="status" label="Status">
                <Select options={statusOptions} />
              </Form.Item>
            </Col>
          </Row>
        </EditorSection>

      </Form>
    </div>
  );
}

function DepartureEditorRow({
  field,
  form,
  onRemove,
  status,
}: {
  field: FormListFieldData;
  form: FormInstance<TourRecord>;
  onRemove: () => void;
  status?: TourDepartureStatus;
}) {
  const { name } = field;

  return (
    <div className="cms-tour-departure-row">
      <Form.Item name={[name, "id"]} hidden>
        <Input />
      </Form.Item>
      <Form.Item
        name={[name, "date"]}
        label="Departure date"
        rules={[{ required: true, message: "Select a complete departure date" }]}
      >
        <Input type="date" />
      </Form.Item>
      <Form.Item
        name={[name, "statusVisible"]}
        label="Show status"
        valuePropName="checked"
      >
        <Switch checkedChildren="Yes" unCheckedChildren="No" />
      </Form.Item>
      <Form.Item name={[name, "status"]} label="Booking status">
        <Select
          options={departureStatusOptions}
          onChange={(nextStatus: TourDepartureStatus) => {
            if (nextStatus === "limited" && form.getFieldValue(["departureSchedule", name, "remainingSeats"]) === undefined) {
              form.setFieldValue(["departureSchedule", name, "remainingSeats"], 10);
            }
          }}
        />
      </Form.Item>
      {status === "limited" ? (
        <Form.Item
          name={[name, "remainingSeats"]}
          label="Remaining seats"
          rules={[{ required: true, type: "number", min: 0, message: "Enter remaining seats" }]}
        >
          <InputNumber min={0} precision={0} style={{ width: "100%" }} />
        </Form.Item>
      ) : null}
      <Button danger icon={<DeleteOutlined />} onClick={onRemove} aria-label="Remove departure">
        Remove
      </Button>
    </div>
  );
}

function EditorSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cms-tour-editor-section">
      <div className="cms-tour-editor-section-heading">
        <span className="cms-tour-editor-section-marker" aria-hidden="true" />
        <Typography.Title level={5}>{title}</Typography.Title>
      </div>
      <div className="cms-tour-editor-section-body">{children}</div>
    </section>
  );
}

function PriceField({ name, label }: { name: keyof TourRecord["fares"]; label: string }) {
  return (
    <Col xs={24} sm={12} lg={8} xl={4}>
      <Form.Item name={["fares", name]} label={`${label} price (CAD)`}>
        <Input />
      </Form.Item>
    </Col>
  );
}

function ToggleField({
  name,
  label,
  tooltip,
}: {
  name: "specialOffer" | "specialDeals";
  label: string;
  tooltip?: string;
}) {
  return (
    <Col xs={24} md={12} lg={8}>
      <Form.Item
        name={name}
        label={label}
        tooltip={tooltip}
        valuePropName="checked"
        className="cms-tour-editor-toggle"
      >
        <Switch checkedChildren="Yes" unCheckedChildren="No" />
      </Form.Item>
    </Col>
  );
}

function DestinationCategoryToggles({
  categories,
}: {
  categories: DestinationCategory[];
}) {
  const form = Form.useFormInstance<TourRecord>();
  const selected = (Form.useWatch("destinationCategoryIds", form) as string[] | undefined) ?? [];

  return (
    <>
      {categories.map((category) => {
        const checked = selected.includes(category.id);
        return (
          <Col xs={24} md={12} lg={8} key={category.id}>
            <Form.Item
              label={category.titleEn}
              tooltip="Synced with Destination names in the homepage Category Grid module"
              className="cms-tour-editor-toggle"
            >
              <Switch
                checked={checked}
                checkedChildren="Yes"
                unCheckedChildren="No"
                onChange={(nextChecked) => {
                  const nextIds = nextChecked
                    ? [...selected, category.id]
                    : selected.filter((id) => id !== category.id);
                  form.setFieldValue("destinationCategoryIds", [...new Set(nextIds)]);
                }}
              />
            </Form.Item>
          </Col>
        );
      })}
    </>
  );
}

"use client";

import { PageContainer, ProLayout } from "@ant-design/pro-components";
import { App, Breadcrumb, Button, Space, Tag, Tooltip } from "antd";
import Link from "next/link";
import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { BookingsWorkspace } from "@/components/bookings-workspace";
import { AdminAccountMenu } from "@/components/admin-account-menu";
import { HomeModuleEditor } from "@/components/home-module-editor";
import { PaymentsWorkspace } from "@/components/payments-workspace";
import { PageHeaderActionsTarget } from "@/components/page-header-actions";
import { HomeModuleMenuItem, MenuBrandHeader, menuBrandMarkStyle } from "@/components/cms-menu-items";
import { StatusTag } from "@/components/status-tag";
import { ToursWorkspace } from "@/components/tours-workspace";
import { bookingSeeds } from "@/data/cms-seed";
import type { Service } from "@/data/services";
import type { Testimonial } from "@/data/testimonials";
import {
  AdminApiError,
  readAdminApiResponse,
} from "@/lib/admin-api-response";
import {
  applyPersistedHomeModule,
  clearWorkspaceFocus,
  createInitialAdminState,
  getActiveModule,
  getWorkspaceTitle,
  isContentEditorWorkspace,
  openBooking,
  openPayment,
  mergeLoadedHomeModules,
  replaceHomeModule,
  selectHomeModule,
  selectWorkspace,
  updateHomeModuleField,
  type AdminState,
} from "@/lib/admin-state";
import { getInquiryBookings, mergeBookingUpdates } from "@/lib/workspace-view-models";
import {
  getPathFromAdminState,
  layoutRouteConfig,
  parseLayoutPath,
} from "@/lib/layout-routes";
import type { DestinationCategory } from "@/lib/destination-categories";
import { proLayoutToken } from "@/theme/mid-earth-theme";
import type { BookingRecord, HomeModuleId, HomeModuleRecord, PaymentRecord, SiteSettings, TourRecord } from "@/types/cms";

const subscribeToHydration = () => () => {};
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

type AdminShellProps = {
  adminEmail: string;
  initialHomeModules: HomeModuleRecord[];
  initialDestinationCategories: DestinationCategory[];
  initialServices: Service[];
  initialTestimonials: Testimonial[];
  initialPayments: PaymentRecord[];
  initialBookings?: BookingRecord[];
  initialTours?: TourRecord[];
};

export function AdminShell({
  adminEmail,
  initialHomeModules,
  initialDestinationCategories,
  initialServices,
  initialTestimonials,
  initialPayments,
  initialBookings = bookingSeeds,
  initialTours = [],
}: AdminShellProps) {
  const { message, modal } = App.useApp();
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const [state, setState] = useState<AdminState>(() =>
    mergeLoadedHomeModules(createInitialAdminState(), initialHomeModules),
  );
  const [pendingAction, setPendingAction] = useState<"save" | "publish" | null>(null);
  const [destinationCategories, setDestinationCategories] = useState(
    initialDestinationCategories,
  );
  const [services, setServices] = useState(initialServices);
  const [testimonials, setTestimonials] = useState(initialTestimonials);
  const [bookings, setBookings] = useState(
    initialBookings.length > 0 ? initialBookings : bookingSeeds,
  );
  const [tours, setTours] = useState(initialTours);
  const [hotSalesConflict, setHotSalesConflict] = useState(false);
  const [supplementalDirtyModuleIds, setSupplementalDirtyModuleIds] = useState<
    HomeModuleId[]
  >([]);
  const activeModule = getActiveModule(state);
  const hasSupplementalUnsavedChanges =
    supplementalDirtyModuleIds.includes(activeModule.id);
  const pathname = getPathFromAdminState(state.workspace, state.selectedHomeModuleId);
  const isContentEditor = isContentEditorWorkspace(state.workspace);
  const pageTitle = isContentEditor ? activeModule.name : getWorkspaceTitle(state);
  const pageSubTitle = isContentEditor
    ? state.workspace === "home"
      ? "Fixed homepage module"
      : "Fixed page content"
    : undefined;
  const workspaceBreadcrumbItems =
    state.workspace === "home"
      ? [{ title: getWorkspaceTitle(state) }, { title: pageTitle }]
      : [{ title: pageTitle }];

  const [openKeys, setOpenKeys] = useState<string[]>(["/home"]);

  const homeModuleStatusMap = useMemo(
    () => new Map(state.homeModules.map((module) => [module.id, module.status])),
    [state.homeModules],
  );

  const handleSupplementalDirtyChange = useCallback(
    (moduleId: HomeModuleId, dirty: boolean) => {
      setSupplementalDirtyModuleIds((current) => {
        if (dirty) {
          return current.includes(moduleId) ? current : [...current, moduleId];
        }

        return current.filter((id) => id !== moduleId);
      });
    },
    [],
  );

  function handleMenuClick(path: string) {
    const parsed = parseLayoutPath(path);
    if (parsed.workspace === "home" && parsed.moduleId) {
      setOpenKeys((keys) => (keys.includes("/home") ? keys : [...keys, "/home"]));
      setState((current) => selectHomeModule(current, parsed.moduleId as HomeModuleId));
      return;
    }

    if (parsed.workspace === "home") {
      setOpenKeys((keys) => (keys.includes("/home") ? keys : [...keys, "/home"]));
    }

    setState((current) => selectWorkspace(current, parsed.workspace));
  }

  async function handleSaveDraft() {
    const submittedData = activeModule.data;
    setPendingAction("save");

    try {
      await saveSupplementalHomeData(activeModule.id);

      const response = await fetch(`/api/admin/home-modules/${activeModule.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          module: activeModule,
          expectedUpdatedAt: activeModule.updatedAt,
        }),
      });
      const payload = await readAdminApiResponse<{
        module: HomeModuleRecord;
        tours?: TourRecord[];
        settings?: SiteSettings;
        linkedModules?: HomeModuleRecord[];
      }>(response);
      if (payload.tours) setTours(payload.tours);
      setState((current) => {
        let next = applyPersistedHomeModule(current, payload.module, submittedData);
        for (const linked of payload.linkedModules ?? []) {
          next = applyPersistedHomeModule(next, linked, linked.data);
        }
        return next;
      });
      if (activeModule.id === "hotSales") setHotSalesConflict(false);
      message.success("Draft saved to Supabase");
    } catch (error) {
      if (
        activeModule.id === "hotSales" &&
        error instanceof AdminApiError &&
        error.status === 409
      ) {
        setHotSalesConflict(true);
      }
      message.error(getErrorMessage(error, "Draft could not be saved"));
    } finally {
      setPendingAction(null);
    }
  }

  async function handlePublish() {
    const submittedData = activeModule.data;
    setPendingAction("publish");

    try {
      // Destination names / services / testimonials must save before publish,
      // otherwise the public site keeps old labels (e.g. "Sun Destinations").
      await saveSupplementalHomeData(activeModule.id);

      const response = await fetch(`/api/admin/home-modules/${activeModule.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          expectedUpdatedAt: activeModule.updatedAt,
        }),
      });
      const payload = await readAdminApiResponse<{
        module: HomeModuleRecord;
        tours?: TourRecord[];
        settings?: SiteSettings;
        linkedModules?: HomeModuleRecord[];
      }>(response);
      if (payload.tours) setTours(payload.tours);
      setState((current) => {
        let next = applyPersistedHomeModule(current, payload.module, submittedData);
        for (const linked of payload.linkedModules ?? []) {
          next = applyPersistedHomeModule(next, linked, linked.data);
        }
        return next;
      });
      if (activeModule.id === "hotSales") setHotSalesConflict(false);
      message.success("Module published to the homepage");
    } catch (error) {
      if (
        activeModule.id === "hotSales" &&
        error instanceof AdminApiError &&
        error.status === 409
      ) {
        setHotSalesConflict(true);
      }
      message.error(getErrorMessage(error, "Module could not be published"));
    } finally {
      setPendingAction(null);
    }
  }

  function handleLoadLatestHotSalesData() {
    modal.confirm({
      title: "Load latest Hot Sales data?",
      content:
        "Your unsaved Hot Sales edits will be discarded and replaced with the latest saved data.",
      okText: "Load latest data",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const response = await fetch("/api/admin/home-modules", {
            cache: "no-store",
          });
          const payload = await readAdminApiResponse<{
            modules: HomeModuleRecord[];
            tours: TourRecord[];
          }>(response);
          const latestHotSales = payload.modules.find(
            (module) => module.id === "hotSales",
          );

          if (!latestHotSales) {
            throw new Error("Latest Hot Sales data was not returned");
          }

          setState((current) => replaceHomeModule(current, latestHotSales));
          setTours(payload.tours);
          setHotSalesConflict(false);
          message.success("Latest Hot Sales data loaded");
        } catch (error) {
          message.error(
            getErrorMessage(error, "Latest Hot Sales data could not be loaded"),
          );
        }
      },
    });
  }

  async function saveSupplementalHomeData(moduleId: HomeModuleId) {
    if (moduleId === "categoryGrid") {
      const response = await fetch("/api/admin/destination-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: destinationCategories.map(
            ({ id, titleEn, titleZh, summary, summaryZh, image, busContent }) => ({
              id,
              titleEn,
              titleZh,
              summary,
              summaryZh,
              image,
              busContent,
            }),
          ),
        }),
      });
      const payload = await readAdminApiResponse<{
        categories: DestinationCategory[];
      }>(response);
      setDestinationCategories(payload.categories);
      handleSupplementalDirtyChange(moduleId, false);
      return;
    }

    if (moduleId === "aboutSection") {
      const response = await fetch("/api/admin/services", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ services }),
      });
      const payload = await readAdminApiResponse<{ services: Service[] }>(response);
      setServices(payload.services);
      handleSupplementalDirtyChange(moduleId, false);
      return;
    }

    if (moduleId === "testimonials") {
      const response = await fetch("/api/admin/testimonials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testimonials }),
      });
      const payload = await readAdminApiResponse<{
        testimonials: Testimonial[];
      }>(response);
      setTestimonials(payload.testimonials);
      handleSupplementalDirtyChange(moduleId, false);
    }
  }

  async function handleImageUpload(
    moduleId: HomeModuleId,
    fieldKey: string,
    file: File,
  ): Promise<string> {
    const formData = new FormData();
    formData.set("moduleId", moduleId);
    formData.set("fieldKey", fieldKey);
    formData.set("file", file);

    const response = await fetch("/api/admin/home-modules/upload", {
      method: "POST",
      body: formData,
    });
    const payload = await readAdminApiResponse<{ url: string }>(response);
    return payload.url;
  }

  function handlePreviewDraft() {
    message.info("Preview draft opened");
  }

  if (!mounted) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading CMS workspace"
        style={{ minHeight: "100vh", background: "#f4f1ea" }}
      />
    );
  }

  return (
    <ProLayout
      title="Midearth CMS"
      navTheme="light"
      theme="dark"
      logo={<div style={menuBrandMarkStyle}>MT</div>}
      layout="side"
      fixSiderbar
      fixedHeader
      siderWidth={256}
      route={layoutRouteConfig}
      location={{ pathname }}
      menu={{
        type: "group",
        defaultOpenAll: false,
      }}
      menuProps={{
        theme: "dark",
        openKeys,
        onOpenChange: (keys) => setOpenKeys(keys),
        onClick: ({ key }) => handleMenuClick(String(key)),
      }}
      menuItemRender={(item, dom) => {
        const moduleMatch = item.path?.match(/^\/home\/(.+)$/);
        const moduleId = moduleMatch?.[1] as HomeModuleId | undefined;
        const moduleIndex =
          typeof item.moduleIndex === "number" ? item.moduleIndex : 0;

        if (moduleId && moduleIndex > 0 && item.path) {
          return (
            <HomeModuleMenuItem
              label={String(item.name ?? "")}
              moduleIndex={moduleIndex}
              path={item.path}
              status={homeModuleStatusMap.get(moduleId)}
              onNavigate={handleMenuClick}
            />
          );
        }

        return (
          <Link
            href={item.path ?? "#"}
            onClick={(event) => {
              event.preventDefault();
              if (item.path) {
                handleMenuClick(item.path);
              }
            }}
            style={{ color: "inherit" }}
          >
            {dom}
          </Link>
        );
      }}
      menuHeaderRender={(logo, _title, props) => {
        if (props?.collapsed) {
          return (
            <div className="cms-menu-brand cms-menu-brand--collapsed" aria-label="Midearth CMS">
              {logo}
            </div>
          );
        }

        return <MenuBrandHeader />;
      }}
      token={proLayoutToken}
      contentStyle={{ padding: 0 }}
    >
      <div className="cms-workspace-topbar">
        <Breadcrumb className="cms-workspace-topbar-breadcrumb" items={workspaceBreadcrumbItems} />
        <AdminAccountMenu email={adminEmail} />
      </div>
      <PageContainer
        breadcrumb={{ items: [] }}
        title={
          <Tooltip title={pageTitle}>
            <span className="cms-page-header-title">{pageTitle}</span>
          </Tooltip>
        }
        subTitle={
          pageSubTitle ? (
            <Tooltip title={pageSubTitle}>
              <span className="cms-page-header-subtitle">{pageSubTitle}</span>
            </Tooltip>
          ) : undefined
        }
        extra={
          <div
            className={
              isContentEditor
                ? "cms-page-header-actions cms-page-header-actions--sticky"
                : "cms-page-header-actions"
            }
          >
            {state.workspace === "tours" ? <PageHeaderActionsTarget /> : null}
            {renderPageActions(
              state,
              activeModule,
              hasSupplementalUnsavedChanges,
              {
                onPreviewDraft: handlePreviewDraft,
                onSaveDraft: handleSaveDraft,
                onPublish: handlePublish,
                pendingAction,
              },
            )}
          </div>
        }
        tags={renderPageTags(
          state,
          activeModule,
          hasSupplementalUnsavedChanges,
        )}
      >
        {renderWorkspace(state, activeModule, {
          onModuleFieldChange: (moduleId, key, value) => {
            setState((current) =>
              updateHomeModuleField(current, moduleId, key, value),
            );
          },
          onImageUpload: (fieldKey, file) =>
            handleImageUpload(activeModule.id, fieldKey, file),
          onSupplementalDirtyChange: handleSupplementalDirtyChange,
          destinationCategories,
          services,
          testimonials,
          payments: initialPayments,
          bookings,
          tours,
          hotSalesConflict,
          onLoadLatestHotSalesData: handleLoadLatestHotSalesData,
          onDestinationCategoriesChange: setDestinationCategories,
          onServicesChange: setServices,
          onTestimonialsChange: setTestimonials,
          onBookingsChange: setBookings,
          onToursChange: setTours,
          onHomeModulesChange: (modules) => {
            setState((current) => mergeLoadedHomeModules(current, modules));
          },
          onViewBooking: (bookingId) => {
            setState((current) => openBooking(current, bookingId));
          },
          onViewPayment: (paymentId) => {
            setState((current) => openPayment(current, paymentId));
          },
          onFocusHandled: () => {
            setState((current) => clearWorkspaceFocus(current));
          },
        })}
      </PageContainer>
    </ProLayout>
  );
}

function renderPageTags(
  state: AdminState,
  activeModule: ReturnType<typeof getActiveModule>,
  hasSupplementalUnsavedChanges: boolean,
) {
  if (!isContentEditorWorkspace(state.workspace)) {
    return undefined;
  }

  const tags = [
    <StatusTag key="status" status={activeModule.status} />,
    <Tag key="published" bordered={false} className="cms-version-tag">
      Published v{activeModule.publishedVersion}
    </Tag>,
  ];

  if (activeModule.draftVersion) {
    tags.push(
      <Tag key="draft" bordered className="cms-status-tag cms-status-tag--draft">
        Draft v{activeModule.draftVersion}
      </Tag>,
    );
  }

  if (state.hasUnsavedChanges || hasSupplementalUnsavedChanges) {
    tags.push(
      <Tag key="unsaved" bordered className="cms-status-tag cms-status-tag--draft">
        Unsaved changes
      </Tag>,
    );
  }

  return <Space size={[8, 8]} wrap className="cms-page-header-tags">{tags}</Space>;
}

function renderPageActions(
  state: AdminState,
  activeModule: ReturnType<typeof getActiveModule>,
  hasSupplementalUnsavedChanges: boolean,
  handlers: {
    onPreviewDraft: () => void;
    onSaveDraft: () => void;
    onPublish: () => void;
    pendingAction: "save" | "publish" | null;
  },
) {
  if (isContentEditorWorkspace(state.workspace)) {
    const publishDisabledReason = getPublishDisabledReason(
      state,
      activeModule,
      hasSupplementalUnsavedChanges,
    );
    const canPublish = publishDisabledReason === null;

    return (
      <Space wrap>
        <Button type="text" onClick={handlers.onPreviewDraft}>
          Preview Draft
        </Button>
        <Button
          loading={handlers.pendingAction === "save"}
          disabled={handlers.pendingAction !== null}
          onClick={handlers.onSaveDraft}
        >
          Save Draft
        </Button>
        <Tooltip title={publishDisabledReason ?? undefined}>
          <span className="cms-disabled-action-wrap">
            <Button
              type="primary"
              className="cms-primary-action"
              disabled={!canPublish}
              loading={handlers.pendingAction === "publish"}
              onClick={handlers.onPublish}
            >
              Publish
            </Button>
          </span>
        </Tooltip>
      </Space>
    );
  }

  return null;
}

function getPublishDisabledReason(
  state: AdminState,
  activeModule: ReturnType<typeof getActiveModule>,
  hasSupplementalUnsavedChanges: boolean,
): string | null {
  if (state.hasUnsavedChanges || hasSupplementalUnsavedChanges) {
    return "Save draft before publishing";
  }

  if (activeModule.status === "published") {
    return "Already published. Edit content and save draft to publish updates.";
  }

  return null;
}

function renderWorkspace(
  state: AdminState,
  activeModule: ReturnType<typeof getActiveModule>,
  handlers: {
    onModuleFieldChange: (
      moduleId: HomeModuleId,
      key: string,
      value: (typeof activeModule.data)[string],
    ) => void;
    onImageUpload: (fieldKey: string, file: File) => Promise<string>;
    onSupplementalDirtyChange: (
      moduleId: HomeModuleId,
      dirty: boolean,
    ) => void;
    destinationCategories: DestinationCategory[];
    services: Service[];
    testimonials: Testimonial[];
    payments: PaymentRecord[];
    bookings: BookingRecord[];
    tours: TourRecord[];
    hotSalesConflict: boolean;
    onLoadLatestHotSalesData: () => void;
    onDestinationCategoriesChange: (categories: DestinationCategory[]) => void;
    onServicesChange: (services: Service[]) => void;
    onTestimonialsChange: (testimonials: Testimonial[]) => void;
    onBookingsChange: (bookings: BookingRecord[]) => void;
    onToursChange: (tours: TourRecord[]) => void;
    onHomeModulesChange: (modules: HomeModuleRecord[]) => void;
    onViewBooking: (bookingId: string) => void;
    onViewPayment: (paymentId: string) => void;
    onFocusHandled: () => void;
  },
) {
  if (isContentEditorWorkspace(state.workspace)) {
    return (
      <HomeModuleEditor
        module={activeModule}
        onChange={(key, value) =>
          handlers.onModuleFieldChange(activeModule.id, key, value)
        }
        onImageUpload={handlers.onImageUpload}
        onSupplementalDirtyChange={handlers.onSupplementalDirtyChange}
        destinationCategories={handlers.destinationCategories}
        services={handlers.services}
        testimonials={handlers.testimonials}
        tours={handlers.tours}
        hotSalesConflict={handlers.hotSalesConflict}
        onLoadLatestHotSalesData={handlers.onLoadLatestHotSalesData}
        onDestinationCategoriesChange={handlers.onDestinationCategoriesChange}
        onServicesChange={handlers.onServicesChange}
        onTestimonialsChange={handlers.onTestimonialsChange}
      />
    );
  }

  if (state.workspace === "tours") {
    return (
      <ToursWorkspace
        tours={handlers.tours}
        destinationCategories={handlers.destinationCategories}
        onToursChange={handlers.onToursChange}
        onLinkedModulesChange={handlers.onHomeModulesChange}
      />
    );
  }

  if (state.workspace === "bookings") {
    return (
      <BookingsWorkspace
        bookings={handlers.bookings}
        payments={handlers.payments}
        focusBookingId={state.focusBookingId}
        onFocusHandled={handlers.onFocusHandled}
        onViewPayment={handlers.onViewPayment}
        onBookingsChange={handlers.onBookingsChange}
      />
    );
  }

  if (state.workspace === "inquiries") {
    return (
      <BookingsWorkspace
        bookings={getInquiryBookings(handlers.bookings)}
        focusBookingId={state.focusBookingId}
        onFocusHandled={handlers.onFocusHandled}
        onBookingsChange={(updatedInquiries) =>
          handlers.onBookingsChange(mergeBookingUpdates(handlers.bookings, updatedInquiries))
        }
        variant="inquiries"
      />
    );
  }

  if (state.workspace === "payments") {
    return (
      <PaymentsWorkspace
        payments={handlers.payments}
        bookings={handlers.bookings}
        focusPaymentId={state.focusPaymentId}
        onFocusHandled={handlers.onFocusHandled}
        onViewBooking={handlers.onViewBooking}
      />
    );
  }

  return null;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

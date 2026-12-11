"use client";

import { ProTable } from "@ant-design/pro-components";
import type { ProColumns } from "@ant-design/pro-components";
import { App, Button, Card, Col, Descriptions, Divider, Empty, Row, Space, Statistic, Tag, Tooltip, Typography } from "antd";
import { useCallback, useMemo, useState } from "react";
import { formatAdminDateTime } from "@/lib/admin-date-time";
import { getBookingStatusCounts, getPaymentsForBooking } from "@/lib/workspace-view-models";
import { formatCurrencyAmount } from "@/lib/cad-price";
import { getBookingRoomSelections, getRoomTypeLabel } from "@/lib/room-pricing";
import type { BookingRecord, BookingSource, BookingStatus, PaymentRecord } from "@/types/cms";

type BookingsWorkspaceProps = {
  bookings: BookingRecord[];
  payments?: PaymentRecord[];
  focusBookingId?: string | null;
  onFocusHandled?: () => void;
  onViewPayment?: (paymentId: string) => void;
  onBookingsChange?: (bookings: BookingRecord[]) => void;
  variant?: "bookings" | "inquiries";
};

const sourceLabels: Record<BookingSource, string> = {
  tour_email: "Tour email",
  phone: "Phone",
  quote_request: "Quote request",
  manual: "Manual",
};

const statusLabels: Record<BookingStatus, string> = {
  new: "New",
  contacted: "Contacted",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
};

const statusTagClassNames: Record<BookingStatus, string> = {
  new: "cms-booking-tag cms-booking-tag--new",
  contacted: "cms-booking-tag cms-booking-tag--contacted",
  confirmed: "cms-booking-tag cms-booking-tag--confirmed",
  cancelled: "cms-booking-tag cms-booking-tag--cancelled",
  completed: "cms-booking-tag cms-booking-tag--completed",
};

export function BookingsWorkspace({
  bookings,
  payments = [],
  focusBookingId,
  onFocusHandled,
  onViewPayment,
  onBookingsChange,
  variant = "bookings",
}: BookingsWorkspaceProps) {
  const { message } = App.useApp();
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const counts = getBookingStatusCounts(bookings);
  const focusedBookingExists =
    focusBookingId !== null &&
    focusBookingId !== undefined &&
    bookings.some((booking) => booking.id === focusBookingId);
  const selectedId = focusedBookingExists ? focusBookingId : localSelectedId;

  const selectedBooking = useMemo(
    () => bookings.find((booking) => booking.id === selectedId) ?? null,
    [bookings, selectedId],
  );

  const relatedPayments = useMemo(
    () => (selectedBooking ? getPaymentsForBooking(payments, selectedBooking.id) : []),
    [payments, selectedBooking],
  );

  const markContactedDisabledReason = getMarkContactedDisabledReason(selectedBooking);
  const isInquiryInbox = variant === "inquiries";

  const handleSelectBooking = useCallback(
    (bookingId: string) => {
      setLocalSelectedId(bookingId);
      onFocusHandled?.();
    },
    [onFocusHandled],
  );

  async function markContacted() {
    if (!selectedBooking || selectedBooking.status !== "new") return;
    setUpdatingId(selectedBooking.id);
    try {
      const response = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedBooking.id, status: "contacted" }),
      });
      const payload = (await response.json()) as {
        booking?: BookingRecord;
        error?: string;
      };
      if (!response.ok || !payload.booking) {
        throw new Error(payload.error ?? "Unable to update booking");
      }
      onBookingsChange?.(
        bookings.map((booking) =>
          booking.id === payload.booking!.id ? payload.booking! : booking,
        ),
      );
      message.success("Booking marked as contacted");
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Unable to update booking",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const columns: ProColumns<BookingRecord>[] = useMemo(
    () => [
      {
        title: "Reference",
        dataIndex: "reference",
        render: (_, record) => (
          <span className="cms-table-title-link">{record.reference}</span>
        ),
      },
      {
        title: "Customer",
        dataIndex: "customerName",
      },
      ...(isInquiryInbox
        ? [
            {
              title: "Email",
              dataIndex: "customerEmail",
              render: (_: unknown, record: BookingRecord) => record.customerEmail ?? "-",
            },
            {
              title: "Phone",
              dataIndex: "customerPhone",
              render: (_: unknown, record: BookingRecord) => record.customerPhone ?? "-",
            },
            {
              title: "Message",
              dataIndex: "notes",
              ellipsis: true,
              render: (_: unknown, record: BookingRecord) => record.notes ?? "-",
            },
          ]
        : [
            {
              title: "Tour",
              dataIndex: "tourTitle",
              render: (_: unknown, record: BookingRecord) => record.tourTitle ?? "General inquiry",
            },
            {
              title: "Source",
              dataIndex: "source",
              render: (_: unknown, record: BookingRecord) => (
                <Space size={4} wrap>
                  <Tag className="cms-booking-source-tag">{sourceLabels[record.source]}</Tag>
                  {record.inquirySubmittedAt ? <Tag color="gold">Inquiry submitted</Tag> : null}
                </Space>
              ),
            },
          ]),
      {
        title: "Status",
        dataIndex: "status",
        render: (_, record) => (
          <Tag bordered className={statusTagClassNames[record.status]}>
            {statusLabels[record.status]}
          </Tag>
        ),
      },
      {
        title: "Created",
        dataIndex: "createdAt",
        render: (_, record) => formatAdminDateTime(record.createdAt),
      },
    ],
    [isInquiryInbox],
  );

  return (
    <Space direction="vertical" size={24} style={{ width: "100%" }}>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="New" value={counts.new} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Contacted" value={counts.contacted} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Confirmed" value={counts.confirmed} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Completed" value={counts.completed} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[24, 24]}>
        <Col xs={24} xl={16}>
          <ProTable<BookingRecord>
            columns={columns}
            dataSource={bookings}
            loading={updatingId !== null}
            rowKey="id"
            expandable={{ childrenColumnName: "__tableChildren" }}
            search={false}
            options={{ density: true, setting: true, reload: false }}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 860 }}
            toolBarRender={() => [
              <Button
                key="export"
                onClick={() => message.info("Export will be available when API is connected")}
              >
                Export
              </Button>,
              <Tooltip
                key="mark-contacted-tooltip"
                title={markContactedDisabledReason ?? "Mark this booking as contacted"}
              >
                <span className="cms-disabled-action-wrap">
                  <Button
                    key="mark-contacted"
                    type="primary"
                    className="cms-primary-action"
                    disabled={markContactedDisabledReason !== null || updatingId !== null}
                    loading={updatingId === selectedBooking?.id}
                    onClick={() => void markContacted()}
                  >
                    Mark contacted
                  </Button>
                </span>
              </Tooltip>,
            ]}
            onRow={(record) => ({
              onClick: () => handleSelectBooking(record.id),
              style: {
                cursor: "pointer",
                background: record.id === selectedId ? "#fbf9f4" : undefined,
              },
            })}
            locale={{
              emptyText: (
                <Empty description="No booking requests yet">
                  <Typography.Text type="secondary">
                    {isInquiryInbox
                      ? "Requests sent through the Contact Us form will appear here."
                      : "Requests from tour emails, phone calls, and quote forms will appear here."}
                  </Typography.Text>
                </Empty>
              ),
            }}
          />
        </Col>

        <Col xs={24} xl={8}>
          <BookingDetailsPanel
            booking={selectedBooking}
            relatedPayments={relatedPayments}
            onViewPayment={onViewPayment}
            variant={variant}
          />
        </Col>
      </Row>
    </Space>
  );
}

function BookingDetailsPanel({
  booking,
  relatedPayments,
  onViewPayment,
  variant,
}: {
  booking: BookingRecord | null;
  relatedPayments: PaymentRecord[];
  onViewPayment?: (paymentId: string) => void;
  variant: "bookings" | "inquiries";
}) {
  if (!booking) {
    return (
      <Card>
        <Empty description="Select a booking to see details" />
      </Card>
    );
  }
  const roomSelections = getBookingRoomSelections(booking);

  return (
    <Card title={variant === "inquiries" ? "Inquiry details" : "Booking details"}>
      <Descriptions key={booking.id} column={1} styles={{ content: { minWidth: 0 } }}>
        <Descriptions.Item label="Reference">{booking.reference}</Descriptions.Item>
        <Descriptions.Item label="Status">
          <Tag bordered className={statusTagClassNames[booking.status]}>
            {statusLabels[booking.status]}
          </Tag>
        </Descriptions.Item>
        {variant === "bookings" ? <Descriptions.Item label="Source">{sourceLabels[booking.source]}</Descriptions.Item> : null}
        <Descriptions.Item label="Customer">{booking.customerName}</Descriptions.Item>
        <Descriptions.Item label="Email">{booking.customerEmail ?? "—"}</Descriptions.Item>
        <Descriptions.Item label="Phone">{booking.customerPhone ?? "—"}</Descriptions.Item>
        {variant === "bookings" ? <Descriptions.Item label="Tour">{booking.tourTitle ?? "General inquiry"}</Descriptions.Item> : null}
        {variant === "bookings" ? <Descriptions.Item label="Tour code">{booking.tourCode ?? "—"}</Descriptions.Item> : null}
        {variant === "bookings" ? <Descriptions.Item label="Departure">{booking.departureDate ? formatDateOnly(booking.departureDate) : "—"}</Descriptions.Item> : null}
        {variant === "bookings" ? <Descriptions.Item label="Party size">{booking.partySize ?? "—"}</Descriptions.Item> : null}
        {variant === "bookings" && roomSelections.length > 0 ? (
          <Descriptions.Item label="Rooms">
            {roomSelections.map((selection) => `${selection.quantity} × ${getRoomTypeLabel(selection.roomType, "en")}`).join(", ")}
          </Descriptions.Item>
        ) : null}
        <Descriptions.Item label={variant === "inquiries" ? "Message" : "Notes"}>{booking.notes ?? "—"}</Descriptions.Item>
        {variant === "bookings" && booking.inquirySubmittedAt ? <Descriptions.Item label="Inquiry submitted">{formatAdminDateTime(booking.inquirySubmittedAt)}</Descriptions.Item> : null}
        {variant === "bookings" && booking.inquirySubmittedAt ? <Descriptions.Item label="Customer question">{booking.inquiryMessage || "No question provided"}</Descriptions.Item> : null}
        {variant === "bookings" && booking.addOnSelections?.length ? (
          <Descriptions.Item label="Selected add-ons">
            {booking.addOnSelections.map((selection) =>
              `${selection.addOnId} — ${selection.ticketTypeId} × ${selection.quantity}`
            ).join(", ")}
          </Descriptions.Item>
        ) : null}
        {variant === "bookings" && booking.inquirySubmittedAt ? <Descriptions.Item label="Inquiry notification">{booking.inquiryEmailError ? <Tag color="error">Failed</Tag> : booking.inquiryEmailSentAt ? <Tag color="success">Sent</Tag> : <Tag>Pending</Tag>}</Descriptions.Item> : null}
        <Descriptions.Item label="Created">{formatAdminDateTime(booking.createdAt)}</Descriptions.Item>
        <Descriptions.Item label="Updated">{formatAdminDateTime(booking.updatedAt)}</Descriptions.Item>
      </Descriptions>

      {variant === "bookings" ? <PaymentRecords relatedPayments={relatedPayments} onViewPayment={onViewPayment} /> : null}
    </Card>
  );
}

function PaymentRecords({ relatedPayments, onViewPayment }: { relatedPayments: PaymentRecord[]; onViewPayment?: (paymentId: string) => void }) {
  return (
    <>
      <Divider style={{ margin: "16px 0" }} />
      <Typography.Title level={5} style={{ marginTop: 0 }}>Payment records</Typography.Title>
      {relatedPayments.length === 0 ? <Typography.Text type="secondary">No payments recorded for this booking.</Typography.Text> : (
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          {relatedPayments.map((payment) => (
            <Card key={payment.id} size="small" className="cms-related-payment-card">
              <Space direction="vertical" size={4} style={{ width: "100%" }}>
                <Space align="center" style={{ justifyContent: "space-between", width: "100%" }}>
                  <Typography.Link onClick={() => onViewPayment?.(payment.id)}>{payment.reference}</Typography.Link>
                  <Typography.Text strong>{formatPaymentAmount(payment.amount, payment.currency, payment.type === "refund")}</Typography.Text>
                </Space>
                <Typography.Text type="secondary">{payment.description}</Typography.Text>
                <Typography.Text type="secondary">{payment.paidAt ? formatAdminDateTime(payment.paidAt) : "Not paid yet"} · {payment.status}</Typography.Text>
              </Space>
            </Card>
          ))}
        </Space>
      )}
    </>
  );
}

function getMarkContactedDisabledReason(booking: BookingRecord | null): string | null {
  if (!booking) {
    return "Select a booking from the list first";
  }

  if (booking.status !== "new") {
    return "Only new bookings can be marked as contacted";
  }

  return null;
}

function formatDateOnly(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatPaymentAmount(amount: number, currency: string, isRefund: boolean): string {
  const formatted = formatCurrencyAmount(amount, currency);

  return isRefund ? `-${formatted}` : formatted;
}

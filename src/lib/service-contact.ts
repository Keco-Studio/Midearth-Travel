import {
  SERVICE_WECHAT_LABEL,
  SERVICE_WECHAT_QR,
  SERVICE_WHATSAPP_LABEL,
  SERVICE_WHATSAPP_QR,
} from "../data/service-pages.ts";
import { getStringContent, type ContentData } from "./content-values.ts";

export type ServiceContact = {
  platform: "WhatsApp" | "WeChat";
  label: string;
  qrImage: string;
  alt: string;
};

export function resolveServiceContact(
  content: ContentData,
  lang: "en" | "zh",
): ServiceContact {
  if (lang === "zh") {
    return {
      platform: "WeChat",
      label: getStringContent(content, "wechatLabel", SERVICE_WECHAT_LABEL),
      qrImage: getStringContent(content, "wechatQrImage", SERVICE_WECHAT_QR),
      alt: "WeChat QR code",
    };
  }

  return {
    platform: "WhatsApp",
    label: getStringContent(content, "whatsappLabel", SERVICE_WHATSAPP_LABEL),
    qrImage: getStringContent(content, "whatsappQrImage", SERVICE_WHATSAPP_QR),
    alt: "WhatsApp QR code",
  };
}

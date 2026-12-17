import assert from "node:assert/strict";
import test from "node:test";
import { resolveServiceContact } from "../src/lib/service-contact.ts";

const content = {
  whatsappLabel: "WhatsApp English",
  whatsappQrImage: "/contact/wa-custom.jpg",
  wechatLabel: "微信扫码咨询",
  wechatQrImage: "/contact/wx-custom.jpg",
};

test("selects WhatsApp for English and WeChat for Chinese", () => {
  assert.deepEqual(resolveServiceContact(content, "en"), {
    platform: "WhatsApp",
    label: "WhatsApp English",
    qrImage: "/contact/wa-custom.jpg",
    alt: "WhatsApp QR code",
  });
  assert.deepEqual(resolveServiceContact(content, "zh"), {
    platform: "WeChat",
    label: "微信扫码咨询",
    qrImage: "/contact/wx-custom.jpg",
    alt: "WeChat QR code",
  });
});

test("uses bundled defaults only when legacy keys are missing", () => {
  assert.equal(resolveServiceContact({}, "zh").qrImage, "/contact/wechat-qr.jpg");
  assert.equal(resolveServiceContact({ wechatQrImage: "" }, "zh").qrImage, "");
  assert.equal(resolveServiceContact({ whatsappQrImage: "" }, "en").qrImage, "");
});

test("does not let one platform configuration change the other", () => {
  assert.equal(
    resolveServiceContact(
      { ...content, wechatQrImage: "/new-wechat.jpg" },
      "en",
    ).qrImage,
    "/contact/wa-custom.jpg",
  );
});

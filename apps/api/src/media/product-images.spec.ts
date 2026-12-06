import { describe, expect, it } from "vitest";
import { productImages } from "./product-images";

describe("product image serialization", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("makes legacy internal media URLs usable on every public surface", () => {
    expect(productImages({ imageUrl: `http://api.apnacity.svc.cluster.local/v1/media/raw/${id}` }))
      .toEqual([`${(process.env.PUBLIC_API_URL ?? "https://apnacee.rudicooli.com").replace(/\/+$/, "")}/v1/media/raw/${id}`]);
  });
  it("preserves primary order and every unique gallery image", () => {
    expect(productImages({ imageUrl: "https://images.example/a.jpg", images: ["https://images.example/a.jpg", "https://images.example/b.jpg"] }))
      .toEqual(["https://images.example/a.jpg", "https://images.example/b.jpg"]);
  });
  it("handles missing or malformed attributes and rejects script URLs", () => {
    expect(productImages(null)).toEqual([]);
    expect(productImages({ imageUrl: "javascript:alert(1)", images: [null, 2, ""] })).toEqual([]);
  });
});

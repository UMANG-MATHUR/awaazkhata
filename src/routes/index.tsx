import { createFileRoute } from "@tanstack/react-router";
import { AwaazKhata } from "@/components/khata/AwaazKhata";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AwaazKhata — Voice Ledger for Kirana Stores" },
      { name: "description", content: "Speak udhaar and jama in Hindi, Rajasthani, Punjabi, Marathi, Telugu, Tamil or English." },
      { property: "og:title", content: "AwaazKhata — Voice Ledger for Kirana Stores" },
      { property: "og:description", content: "A zero-touch, multilingual voice khata for Indian kirana shops." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <AwaazKhata />;
}

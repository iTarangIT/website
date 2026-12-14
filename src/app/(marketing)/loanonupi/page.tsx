import ConnectForm from "@/components/connect/ConnectForm";
import { Card, CardContent } from "@/components/ui/Card";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Connect",
  description: "Share your name, mobile number and location to connect with iTarang.",
  path: "/loanonupi",
});

export default function ConnectPage() {
  return (
    <section className="bg-surface-warm py-12 md:py-20">
      <div className="mx-auto max-w-lg px-4 sm:px-6">
        <h1 className="text-4xl tracking-tight text-gray-900 md:text-5xl">Connect with iTarang</h1>
        <p className="mb-8 mt-3 font-sans text-lg text-gray-600">
          Share your details to continue.
        </p>
        <Card className="border-gray-200/60 shadow-xl shadow-gray-900/5">
          <CardContent>
            <ConnectForm />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

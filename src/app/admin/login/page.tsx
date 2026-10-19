import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { authConfigError } from "@/lib/password";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Owner login",
};

export default function LoginPage() {
  const problem = authConfigError();

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">Shop owner</p>
        <h1>Owner login</h1>
        <p className="lede">This page is for the shop owner. Customers do not need an account.</p>
        {problem ? (
          <p className="alert" role="alert">
            {problem}
          </p>
        ) : (
          <LoginForm />
        )}
      </div>
    </main>
  );
}

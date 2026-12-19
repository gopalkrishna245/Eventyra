import { currentIdentity } from "@/server/auth";
import { sessionCsrf } from "@/server/payment-http";

export async function csrfForForm() {
  const identity = await currentIdentity();
  return identity ? sessionCsrf(identity) : "";
}

export async function CsrfField() {
  return <input type="hidden" name="_csrf" value={await csrfForForm()} />;
}

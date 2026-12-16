import Image from "next/image";

// The wordmark above the sign-in, reset, set-password, error and not-found
// cards. The logo file is made for a dark ground, so it sits on a navy chip.
export function AuthBrand() {
  return (
    <div className="auth-brand">
      <Image alt="Cospire" height={57} priority src="/cospire-wordmark.png" width={158} />
    </div>
  );
}

/* eslint-disable @next/next/no-img-element */
export const LOGO_URL = "https://1password.com/logo-images/1password-logo-desktop-light@2x.png";

export default function Logo() {
  return <img className="logo" src={LOGO_URL} alt="1Password" width={100} />;
}

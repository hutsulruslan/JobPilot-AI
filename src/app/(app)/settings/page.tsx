import { LogOut, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { button } from "@/components/button";
import { Page } from "@/components/page";
import { chooseAppearance } from "@/lib/appearance/actions";
import type { Setting } from "@/lib/appearance/choices";
import { readAppearance } from "@/lib/appearance/read";
import { signOut } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { theme, motion } = await readAppearance();
  const { data } = await (await createClient()).auth.getClaims();

  return (
    <Page title="Settings">
      <section className="card">
        <h2 className="text-heading font-medium">Appearance</h2>
        <div>
          <Choice
            setting="theme"
            name="Theme"
            hint="System follows your device."
            current={theme}
            options={[
              { value: "system", name: "System", Icon: Monitor },
              { value: "light", name: "Light", Icon: Sun },
              { value: "dark", name: "Dark", Icon: Moon },
            ]}
          />
          <Choice
            setting="motion"
            name="Motion"
            hint="Off removes every animation. Nothing else changes."
            current={motion}
            options={[
              { value: "system", name: "System" },
              { value: "on", name: "On" },
              { value: "off", name: "Off" },
            ]}
          />
        </div>
      </section>
      <section className="card items-start">
        <h2 className="text-heading font-medium">Account</h2>
        <p>{data?.claims.email}</p>
        <form action={signOut}>
          <button className={button.secondary}>
            <LogOut size={18} strokeWidth={1.6} />
            Sign out
          </button>
        </form>
      </section>
    </Page>
  );
}

type ChoiceProps = {
  setting: Setting;
  name: string;
  hint: string;
  /** Undefined means System. */
  current: string | undefined;
  options: { value: string; name: string; Icon?: LucideIcon }[];
};

function Choice({ setting, name, hint, current = "system", options }: ChoiceProps) {
  return (
    <form
      action={chooseAppearance}
      className="flex flex-col justify-between gap-x-6 gap-y-2 border-line py-4 not-first:border-t icons:flex-row icons:items-center"
    >
      <div>
        <p id={`${setting}-name`} className="font-medium">
          {name}
        </p>
        <p id={`${setting}-hint`} className="text-small text-muted">
          {hint}
        </p>
      </div>
      <div role="group" aria-labelledby={`${setting}-name`} aria-describedby={`${setting}-hint`} className="flex gap-1 self-start rounded-card p-1 icons:self-auto">
        {options.map(({ value, name, Icon }) => (
          <button
            key={value}
            name={setting}
            value={value}
            aria-pressed={value === current}
            className="flex min-h-11 items-center gap-2 rounded-control px-3.5 whitespace-nowrap text-muted transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-canvas"
          >
            {Icon && <Icon size={18} strokeWidth={1.6} className="shrink-0" />}
            {name}
          </button>
        ))}
      </div>
    </form>
  );
}

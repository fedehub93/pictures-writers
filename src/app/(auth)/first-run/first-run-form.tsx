"use client";

import "client-only";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

type FirstRunFormProps = {
  defaultSiteName: string;
  defaultSiteUrl: string;
};

export function FirstRunForm({
  defaultSiteName,
  defaultSiteUrl,
}: FirstRunFormProps) {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [siteName, setSiteName] = useState(defaultSiteName);
  const [siteUrl, setSiteUrl] = useState(defaultSiteUrl);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/bootstrap/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret,
          siteName,
          siteUrl,
          name,
          email,
          password,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(result.error ?? "The first run could not be completed");
        return;
      }

      router.push("/admin/dashboard");
      router.refresh();
    } catch {
      setError("The first run could not be completed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardTitle>Set up this Installation</CardTitle>
        <CardDescription>
          Create the first backoffice administrator and record the address this
          site is served on. Use the secret from <code>BOOTSTRAP_SECRET</code> in
          the Installation&apos;s environment.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="secret">First-run secret</Label>
            <Input
              id="secret"
              type="password"
              autoComplete="off"
              required
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="siteName">Site name</Label>
            <Input
              id="siteName"
              required
              value={siteName}
              onChange={(event) => setSiteName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="siteUrl">Canonical URL</Label>
            <Input
              id="siteUrl"
              type="url"
              required
              value={siteUrl}
              onChange={(event) => setSiteUrl(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              This must match <code>BETTER_AUTH_URL</code> in the
              Installation&apos;s environment. It is recorded once and cannot
              be changed from the backoffice.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={submitting}>
            Create the administrator
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

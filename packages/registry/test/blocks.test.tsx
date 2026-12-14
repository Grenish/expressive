import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { AiChatboxBlock } from "@/registry/components/blocks/ai-chatbox";
import { AiCopilotBlock } from "@/registry/components/blocks/ai-copilot";
import { MusicPlayerBlock } from "@/registry/components/blocks/music-player";
import { SettingsBlock } from "@/registry/components/blocks/settings";
import { SignInBlock } from "@/registry/components/blocks/sign-in";
import { SignUpBlock } from "@/registry/components/blocks/sign-up";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("SignInBlock", () => {
  it("validates fields, submits password credentials, and switches to magic link", async () => {
    const onSubmit = vi.fn();
    const onMagicLink = vi.fn();
    const { container } = render(<SignInBlock onSubmit={onSubmit} onMagicLink={onMagicLink} />);

    // Submitting empty form shows inline validation and focuses email
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    const email = screen.getByLabelText(/Work email/i);
    const password = screen.getByLabelText(/^Password/i);
    await userEvent.type(email, "ada@expressive.dev");
    await userEvent.type(password, "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        email: "ada@expressive.dev",
        password: "correct-horse-battery",
        remember: true,
      }),
    );

    // Switch to Magic link mode
    await userEvent.click(screen.getByRole("button", { name: "Magic link" }));
    expect(screen.queryByLabelText(/^Password/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Send magic link" }));
    await waitFor(() => expect(onMagicLink).toHaveBeenCalledWith("ada@expressive.dev"));

    await expectNoAxeViolations(container);
  });
});

describe("SignUpBlock", () => {
  it("reveals workspace field in Team mode, evaluates password strength, and submits", async () => {
    const onSubmit = vi.fn();
    const { container } = render(<SignUpBlock onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole("button", { name: "Team" }));
    expect(screen.getByLabelText(/Workspace URL/i)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/First name/i), "Ada");
    await userEvent.type(screen.getByLabelText(/Last name/i), "Lovelace");
    await userEvent.type(screen.getByLabelText(/Work email/i), "ada@expressive.dev");
    await userEvent.type(screen.getByLabelText(/Workspace URL/i), "analytic-engine");
    await userEvent.type(screen.getByLabelText(/^Password/i, { selector: "input" }), "StrongPass9!");

    expect(screen.getByText("Strong")).toBeInTheDocument();

    // Must accept terms before submitting
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Accept the terms to create your account.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        accountType: "team",
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@expressive.dev",
        password: "StrongPass9!",
        workspace: "analytic-engine",
        acceptedTerms: true,
      }),
    );
    expect(await screen.findByText("Check your inbox")).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });
});

describe("AiChatboxBlock", () => {
  it("resets to starters, switches models, and forwards sent prompts", async () => {
    const onSend = vi.fn();
    const { container } = render(<AiChatboxBlock onSend={onSend} />);

    // Starts with preloaded conversation and active model
    expect(screen.getByRole("combobox", { name: "Model" })).toHaveTextContent("Gemini 4 Carbon");

    // New chat shows empty greeting & starter cards
    await userEvent.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.getByText("What are we building today?")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Reasoning effort" }));
    await userEvent.click(await screen.findByRole("option", { name: "High" }));

    // Typing and pressing Enter submits with the active model
    const textarea = screen.getByRole("textbox", { name: "Message" });
    await userEvent.type(textarea, "Explain spring tokens{Enter}");
    expect(onSend).toHaveBeenCalledWith({
      text: "Explain spring tokens",
      files: [],
      model: "gemini-4-carbon",
      effort: "high",
    });

    await expectNoAxeViolations(container);
  });
});

describe("AiCopilotBlock", () => {
  it("manages context chips, toggles Ask/Agent mode, and handles tool approval", async () => {
    const onApproveTool = vi.fn();
    const onSend = vi.fn();
    const { container } = render(<AiCopilotBlock onApproveTool={onApproveTool} onSend={onSend} />);

    // Remove an attached file context chip
    await userEvent.click(screen.getByRole("button", { name: "Remove tokens/colors.ts" }));
    expect(screen.queryByText("tokens/colors.ts")).not.toBeInTheDocument();

    // Approve pending tool call
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onApproveTool).toHaveBeenCalledWith("cop-a-1");

    // Toggle to Ask mode and submit
    await userEvent.click(screen.getByRole("button", { name: "Ask" }));
    const textarea = screen.getByRole("textbox", { name: "Message" });
    await userEvent.type(textarea, "Check focus order{Enter}");
    expect(onSend).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Check focus order",
        mode: "ask",
        model: "claude-opus-5-5",
        effort: "high",
      }),
    );

    await expectNoAxeViolations(container);
  });
});

describe("MusicPlayerBlock", () => {
  it("toggles playback, switches tracks, filters favorites, seeks via lyrics, adjusts EQ & sleep timer, and mutes", async () => {
    const onTrackChange = vi.fn();
    const onPlayStateChange = vi.fn();
    const onToggleFavorite = vi.fn();
    const { container } = render(
      <MusicPlayerBlock
        synthPreview={false}
        onTrackChange={onTrackChange}
        onPlayStateChange={onPlayStateChange}
        onToggleFavorite={onToggleFavorite}
      />,
    );

    // Starts paused on the first track
    expect(screen.getByRole("heading", { name: "Calculated Motion" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    expect(onPlayStateChange).toHaveBeenCalledWith(true, expect.objectContaining({ id: "calculated-motion" }));

    // Advance to the next track
    await userEvent.click(screen.getByRole("button", { name: "Next track" }));
    expect(screen.getByRole("heading", { name: "Amber Horizon" })).toBeInTheDocument();
    expect(onTrackChange).toHaveBeenCalledWith(expect.objectContaining({ id: "amber-horizon" }));

    // Favorite the active track and filter queue to favorites
    await userEvent.click(screen.getByRole("button", { name: "Save to favorites" }));
    expect(onToggleFavorite).toHaveBeenCalledWith("amber-horizon", true);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Favorites \(2\)/i }));
    expect(screen.getByText(/2 tracks/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Favorites \(2\)/i }));

    // Change playback speed via menu
    await userEvent.click(screen.getByRole("button", { name: /Playback speed/i }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "1.25×" }));
    expect(screen.getByRole("button", { name: /Playback speed, 1\.25x/i })).toBeInTheDocument();

    // Switch to Lyrics tab and click a lyric line to jump to its timestamp
    await userEvent.click(screen.getByRole("tab", { name: "Lyrics" }));
    const lyricLine = screen.getByRole("button", { name: /Salt air fading through a golden veil/i });
    await userEvent.click(lyricLine);
    expect(lyricLine).toHaveAttribute("aria-current", "true");

    // Switch to Audio tab, select Bass EQ preset, and enable 15m sleep timer
    await userEvent.click(screen.getByRole("tab", { name: "Audio" }));
    await userEvent.click(screen.getByRole("button", { name: "Bass" }));
    expect(screen.getByText("Bass preset")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "15m" }));
    expect(screen.getAllByText("15:00").length).toBeGreaterThan(0);

    // Mute audio
    await userEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(screen.getByRole("button", { name: "Unmute" })).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });
});

describe("SettingsBlock", () => {
  it("scopes the theme preview and cancels changes across sections", async () => {
    const { container } = render(<SettingsBlock />);
    const root = container.querySelector('[data-slot="settings"]')!;
    await expectNoAxeViolations(container);
    await userEvent.click(screen.getByLabelText("Dark"));
    await userEvent.click(screen.getByLabelText("Teal"));
    expect(root).toHaveStyle({ colorScheme: "dark" });
    expect(document.documentElement.style.colorScheme).toBe("");
    await userEvent.click(screen.getByText("Notifications"));
    await userEvent.click(screen.getByRole("switch", { name: "Mentions" }));
    expect(screen.getByRole("switch", { name: "Mentions" })).not.toBeChecked();
    await userEvent.click(screen.getByText("Cancel"));
    expect(screen.getByRole("switch", { name: "Mentions" })).toBeChecked();
    expect(root).not.toHaveStyle({ colorScheme: "dark" });
    expect(screen.queryByText("Save changes")).not.toBeInTheDocument();
  });

  it("previews text size with the keyboard and keeps the saved size after cancelling later edits", async () => {
    const onSave = vi.fn();
    const { container } = render(<SettingsBlock onSave={onSave} />);
    const root = container.querySelector<HTMLElement>('[data-slot="settings"]')!;
    const slider = screen.getByRole("slider", { name: "Text size" });
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByText("110%")).toBeInTheDocument();
    expect(root.style.getPropertyValue("--ex-type-body-large-size")).toBe("1.1rem");
    await userEvent.click(screen.getByText("Save changes"));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ textSize: 110 }));
    slider.focus();
    await userEvent.keyboard("{End}");
    expect(screen.getByText("130%")).toBeInTheDocument();
    await userEvent.click(screen.getByText("Cancel"));
    expect(screen.getByText("110%")).toBeInTheDocument();
  });

  it("validates the profile and retains the draft after a failed save", async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined);
    render(<SettingsBlock onSave={onSave} initialValues={{ name: "Ada" }} />);
    await userEvent.click(screen.getByText("Profile"));
    await userEvent.clear(screen.getByLabelText("Display name"));
    await userEvent.click(screen.getByText("Privacy"));
    await userEvent.click(screen.getByRole("switch", { name: "Activity status" }));
    await userEvent.click(screen.getByText("Save changes"));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a display name.")).toBeVisible();
    await userEvent.type(screen.getByLabelText("Display name"), "Lin");
    await userEvent.click(screen.getByText("Connections"));
    await userEvent.click(screen.getByRole("button", { name: "Connect GitHub" }));
    await userEvent.click(screen.getByText("Save changes"));
    expect(await screen.findByText(/Couldn’t save/)).toBeVisible();
    await userEvent.click(screen.getByText("Save changes"));
    expect(await screen.findByText("Changes saved")).toBeVisible();
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Lin", activity: false, github: true }));
    expect(screen.queryByText("Save changes")).not.toBeInTheDocument();
  });
});

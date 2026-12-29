import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { DESKTOP, ids, openPage, owner, PHONE, thingsStore } from "@earendil-works/pi-roam/v1/testing";

it("groups native rows, keeps actions available when collapsed and supports the drawer", async (t) => {
	const fixture = await mkdtemp(join(tmpdir(), "ia-test-"));
	t.after(() => rm(fixture, { recursive: true, force: true }));
	const source = join(fixture, "sidebar");
	await cp(new URL("../", import.meta.url), source, {
		recursive: true,
		filter: (path) => !["node_modules", ".git"].includes(basename(path)),
	});
	const page = await openPage(
		{
			plugins: process.env.IA_THEMES ? [source, process.env.IA_THEMES] : [source],
			viewport: DESKTOP,
			as: owner,
			colorScheme: "light",
		},
		context,
	);
	const { server, browser } = page;
	try {
		const store = await thingsStore(server.host, context);
		let session: string | undefined;
		for (const name of ["Research notes", "Website refresh", "Design review"]) {
			session = await store.makeWorkspace(
				{
					workspace: store.pi,
					kind: SessionWorkspace.name,
					name,
					input: {},
					by: { kind: "plugin", plugin: ids.plugin("test.maker") },
				},
				context,
			);
		}
		await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
		await browser.settled("[data-coding-places]");
		await browser.click("[data-coding-places] [data-coding-more]");
		await browser.click('[data-coding-action="pi.coding.pin"]');
		await browser.settled("[data-coding-pinned-item]");
		const shot = async (name: string) => {
			if (process.env.IA_SHOTS) await browser.screenshot(join(process.env.IA_SHOTS, `ia-${name}.png`));
		};
		await shot("expanded");
		const shown = (selector: string) =>
			browser.evaluate<boolean>(`document.querySelector('${selector}').getClientRects().length>0`);
		for (const [group, content] of [
			["pinned", "[data-coding-pinned]"],
			["more", "[data-coding-archive]"],
		] as const) {
			const button = `[data-ia-group=${group}]`;
			assert.equal(await shown(content), true);
			await browser.click(button);
			assert.equal(await shown(content), false);
			await browser.click(button);
		}

		const heading = "[data-ia-group=projects]";
		await browser.click(heading);
		assert.equal(await browser.evaluate('document.querySelector("[data-coding-places]").getClientRects().length'), 0);
		await browser.click(heading);
		await browser.click("[data-coding-rail-collapse]");
		await browser.settled("[data-coding-compact-top] [data-coding-inbox-entry]");
		await shot("compact");
		const inbox = "[data-coding-compact-top] [data-coding-inbox-entry]";
		await browser.click(inbox);
		await browser.wait(`document.querySelector('${inbox}')?.getAttribute('aria-pressed')==='true'`);
		await browser.click(inbox);
		await browser.wait(`document.querySelector('${inbox}')?.getAttribute('aria-pressed')==='false'`);

		await browser.click("[data-coding-rail-collapse]");
		await browser.settled("[data-coding-rail-actions] [data-coding-inbox-entry]");
		await browser.click("[data-coding-pi-settings]");
		await browser.settled("[data-coding-pi-settings=on]");
		await browser.click("[data-coding-pi-settings=on]");
		await browser.settled("[data-coding-pi-settings=off]");
		await browser.click("[data-coding-new-more]");
		await browser.settled("[data-coding-new-menu]");
		await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
		await browser.settled("[data-coding-places]");
		if (process.env.IA_THEMES) {
			await page.open("/?modal=pi.chrome.me/preferences");
			await browser.settled("[data-reframe-switch]");
			await browser.click("[data-reframe-switch]");
			await browser.click("[data-rf-option=smeidu]");
			await browser.wait('document.documentElement.dataset.rfTheme==="smeidu"');
			await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
			await browser.settled("[data-coding-pinned-item]");
			await browser.wait('document.documentElement.dataset.rfTheme==="smeidu"');
			assert.equal(
				await browser.evaluate('getComputedStyle(document.querySelector("[data-coding-sidebar]")).backgroundColor'),
				"rgb(246, 244, 240)",
			);
			await shot("ember");
		}
		await browser.size(PHONE);
		await browser.click("[data-coding-rail-open]");
		await browser.settled("[data-coding-drawer] .ia-start a");
		await browser.settled("[data-coding-drawer]");
		await shot("phone");
	} finally {
		await page.close(context);
	}
});

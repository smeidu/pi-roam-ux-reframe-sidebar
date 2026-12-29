import { Sidebar } from "@earendil-works/elanor-react";
import { bool, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	Components,
	componentOf,
	createPortal,
	DockToRightIcon,
	HomeIcon,
	homePath,
	InboxIcon,
	KeyboardArrowDownIcon,
	LayersIcon,
	PiMark,
	plugin,
	SettingsIcon,
	useLinkHref,
	useMessages,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections, type RailFootModel, RailFootView } from "@earendil-works/pi-roam/v1/web/coding";
import { useLayoutEffect, useRef, useState } from "react";
import { messages } from "./messages.ts";
import { sidebar } from "./plugin.ts";
import "./sidebar.css";

const openSlot = plugin("smeidu.reframe.sidebar").pageSlot<boolean>("open", {
	initial: true,
	stored: { version: 1, schema: bool() },
});
const groups = [
	{ name: "pinned", order: 9 },
	{ name: "projects", order: 49 },
	{ name: "more", order: 60 },
] as const;
export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	self.contribute(
		CodingRailSections,
		groups.map(({ name, order }) => ({
			slot: "body" as const,
			part: sidebar.id(name),
			order,
			component: function Heading({ root }: { root: string }) {
				const [open, setOpen] = usePageSlot(openSlot, `${root}:${name}`);
				const { t } = useMessages(messages);
				return (
					<h3 className="ia-heading">
						<button type="button" data-ia-group={name} aria-expanded={open} onClick={() => setOpen(!open)}>
							{t(name)}
							<KeyboardArrowDownIcon />
						</button>
					</h3>
				);
			},
		})),
	);
	self.contribute(Components, [componentOf(RailFootView, Footer, { replaces: true })]);
});

const next = { none: "content", content: "all", all: "none" } as const;
function Footer({ model }: { model: RailFootModel }) {
	const { frame, inbox, settings, things } = model;
	const compact = frame.kind === "sidebar" && frame.collapsed;
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const foot = useRef<HTMLDivElement>(null);
	const [slots, setSlots] = useState<{ start: HTMLElement; end: HTMLElement }>();
	const createLabel = t("create");
	// Pi owns New, Search, their menus and the compact toolbar. Mount only our own
	// portal targets around them, leaving React's nodes and event handlers in place.
	useLayoutEffect(() => {
		const area = foot.current?.closest("[data-coding-sidebar],[data-coding-drawer-kept]");
		const bar = area?.querySelector(compact ? "[data-coding-compact-top]" : "[data-coding-rail-actions]");
		if (!bar) {
			setSlots(undefined);
			return;
		}
		const start = document.createElement("span"),
			end = document.createElement("span");
		start.className = "ia-start";
		end.className = "ia-end";
		bar.prepend(start);
		bar.append(end);
		let titled: HTMLElement | null = null;
		const sync = () => {
			if (bar.firstElementChild !== start) bar.prepend(start);
			if (bar.lastElementChild !== end) bar.append(end);
			const add = bar.querySelector<HTMLElement>("[data-coding-new]:not([title])");
			if (add && !compact) {
				titled = add;
				add.title = createLabel;
			}
		};
		sync();
		const observer = new MutationObserver(sync);
		observer.observe(bar, { childList: true, subtree: true });
		setSlots({ start, end });
		return () => {
			observer.disconnect();
			if (titled?.title === createLabel) titled.removeAttribute("title");
			start.remove();
			end.remove();
		};
	}, [compact, createLabel]);
	const home = (
		<>
			<span data-coding-pi-mark="">
				<PiMark size={24} />
			</span>
			<a className="ia-chip" title={t("home")} aria-label={t("home")} href={href(homePath([]))}>
				<HomeIcon />
			</a>
		</>
	);
	const mail = inbox && (
		<button
			type="button"
			className="ia-chip"
			data-coding-inbox-entry=""
			title={inbox.tip}
			aria-label={inbox.label}
			aria-pressed={inbox.pressed}
			onClick={inbox.toggle}
		>
			<InboxIcon />
			{inbox.waiting && <span data-coding-inbox-badge="" />}
		</button>
	);
	const toggle = t(compact ? "expand" : "collapse");
	return (
		<div ref={foot} className="ia-footer" data-coding-rail-foot="">
			{slots ? createPortal(home, slots.start) : home}
			{slots ? createPortal(mail, slots.end) : mail}
			{!compact && (
				<button
					type="button"
					className="ia-chip"
					data-coding-things-switch={things.shown}
					aria-label={t(things.shown)}
					title={t(things.shown)}
					onClick={() => things.show(next[things.shown])}
				>
					<LayersIcon />
				</button>
			)}
			<div className="ia-tools">
				{settings && (
					<button
						type="button"
						data-coding-pi-settings={settings.pressed ? "on" : "off"}
						title={t("settings")}
						aria-label={t("settings")}
						aria-pressed={settings.pressed}
						onClick={settings.toggle}
					>
						<SettingsIcon />
					</button>
				)}
				{frame.kind === "sidebar" && (
					<Sidebar.Trigger
						aria-expanded={!compact}
						aria-label={toggle}
						title={toggle}
						data-coding-rail-collapse=""
					>
						<DockToRightIcon />
					</Sidebar.Trigger>
				)}
			</div>
		</div>
	);
}

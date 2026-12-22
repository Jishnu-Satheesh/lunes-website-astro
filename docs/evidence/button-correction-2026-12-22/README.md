# Approved button correction — 2026-12-22

Applied the latest user-provided CTA_banner_btn.png reference: peach/copper155deg gradient, rounded54px pill, dark Explore Lunes label and pale circular arrow badge. One ExploreButton.astro component is used by the final CTA, desktop navbar right action and existing mobile-menu CTA. Native destinations remain /pricing (banner) and /#product (navigation). Production fonts retained.

Modified FinalCta.astro and SiteHeader.astro; added ui/ExploreButton.astro. Generic Button/Hero, Living Signal, mascot adapter/runtime, global motion, Afterglow and package/lock samples are unchanged (integrity.json). Existing founder edits preserved. Latest user request explicitly supersedes the prior Task013A solid-button treatment and authorizes this navbar change.

Browser results:20 cases over319/390/1000/1001/1440 widths, light/dark and home/pricing. Identical gradient/badge/height on banner/navigation, no horizontal overflow or host collision, correct native links and responsive menu, no exceptions. Pause/reduced/quiet/off transform guards remain; keyboard outline uses existing theme focus colour in navbar and peach on dark CTA. Check/build logs recorded; screenshots under this directory. Task preview/browser stopped, shutdown.json confirms4173/9473 closed. No dependency, Git publication or deployment.

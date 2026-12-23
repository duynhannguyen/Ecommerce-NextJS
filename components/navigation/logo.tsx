import { SITE } from "@/lib/site";

/** The fold grows when the pointer is on the parent `group`. */
const Logo = () => {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap font-display text-xl font-bold text-brand dark:text-foreground md:gap-2 md:text-2xl">
      <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true">
        <path
          className="fill-brand"
          d="M4 0h11l9 9v15a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z"
        />
        <path
          className="origin-[24px_0] fill-sun motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-bounce-out motion-safe:group-hover:scale-125"
          d="M15 0l9 9h-6a3 3 0 0 1-3-3z"
        />
      </svg>
      {SITE.shortName}
    </span>
  );
};

export default Logo;

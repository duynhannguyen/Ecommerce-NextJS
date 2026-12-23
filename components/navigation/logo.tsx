import { SITE } from "@/lib/site";

const Logo = () => {
  return (
    <span className="group flex items-center gap-1.5 whitespace-nowrap text-xl font-bold md:gap-2 md:text-2xl">
      <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true">
        <path
          fill="#2453e6"
          d="M4 0h11l9 9v15a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z"
        />
        <path
          className="origin-[24px_0] transition-transform duration-300 group-hover:scale-125 motion-reduce:transition-none"
          fill="#ffd640"
          d="M15 0l9 9h-6a3 3 0 0 1-3-3z"
        />
      </svg>
      {SITE.shortName}
    </span>
  );
};

export default Logo;

import { DOC_LINKS, TOKEN_EXPLORER_URLS } from '../../utils/constants';

export function Footer() {
  return (
    <footer className="border-t border-white/5 mt-auto">
      <div className="container mx-auto px-4 py-6 text-center text-xs text-gray-500 space-y-2">
        <p>CL8Y OTC Swap — BSC</p>
        <div className="flex flex-wrap justify-center gap-4">
          <a
            href={DOC_LINKS.contract}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400/80 hover:text-amber-300"
          >
            Contract docs
          </a>
          <a
            href={DOC_LINKS.tokens}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400/80 hover:text-amber-300"
          >
            Token info
          </a>
          <a
            href={TOKEN_EXPLORER_URLS.cl8y}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400/80 hover:text-amber-300"
          >
            CL8Y token
          </a>
          <a
            href={TOKEN_EXPLORER_URLS.usdt}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400/80 hover:text-amber-300"
          >
            USDT (BSC)
          </a>
        </div>
      </div>
    </footer>
  );
}

import { Button } from "@/shared/ui/button";
import { DownloadIcon, EyeIcon } from "lucide-react";

interface ServiceSampleProps {
  /** The sample document's address, recorded in the product's metadata. */
  attachamentUrl: string;
  /** An image of the sample document, when the product records one. */
  sampleImageUrl?: string | null;
}

/**
 * The "look at a sample" section of a service product.
 *
 * The sample document and its preview image are Installation data (uploaded to
 * the media library and recorded in the product's metadata), so the section
 * renders nothing until an attachment is recorded: without a document there is
 * nothing to show.
 */
export const ServiceSample = ({
  attachamentUrl,
  sampleImageUrl,
}: ServiceSampleProps) => {
  if (!attachamentUrl.trim()) {
    return null;
  }

  return (
    <section className="py-12">
      <div className="container mx-auto px-6 lg:max-w-6xl">
        <div className="flex flex-col lg:flex-row items-center gap-20">
          <div className="flex-1 lg:order-1">
            <h2 className="text-4xl text-foreground mb-8 leading-tight">
              Guarda un esempio <br />
              di Report Professionale
            </h2>
            <p className="text-secondary-foreground text-lg mb-10 leading-relaxed">
              Vogliamo che tu sappia esattamente cosa aspettarti. Il nostro
              report è un documento tecnico di alto livello, formattato secondo
              gli standard dell&apos;industria cinematografica internazionale.
              <br />
              <br />
              Non sono semplici &ldquo;commenti&rdquo;, ma una vera e propria{" "}
              <strong className="text-primary">mappa per la riscrittura</strong>
              . Clicca sul documento per sfogliare un&apos;analisi fac-simile.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Button
                asChild
                type="button"
                size="lg"
                className="bg-foreground flex items-center justify-center gap-3 font-bold transition-all"
              >
                {/* A plain anchor: the address is Installation data, not a
                    typed application route, and it opens in a new tab. */}
                <a href={attachamentUrl} target="_blank" rel="noopener noreferrer">
                  <DownloadIcon size={20} />
                  Scarica PDF
                </a>
              </Button>
            </div>
          </div>

          {/* A plain anchor: the address is Installation data, not a typed
              application route, and it opens in a new tab. */}
          <a
            href={attachamentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 order-1 lg:order-2 flex justify-center lg:justify-end"
          >
            <div className="relative group cursor-zoom-in">
              {/* Document Mockup */}
              <div className="relative bg-white w-[320px] md:w-105 aspect-[1/1.41] shadow-[0_50px_100px_rgba(0,0,0,0.12)] rounded-sm border border-gray-100 p-10 md:p-14 transform group-hover:-rotate-2 group-hover:scale-[1.03] transition-all duration-700 overflow-hidden">
                {/* Facsimile peek: the recorded image when there is one… */}
                {sampleImageUrl?.trim() ? (
                  // The address is Installation data with unknown dimensions,
                  // so next/image cannot infer width/height or a rendition
                  // ladder; the Brand block uses the same plain img approach.
                  // eslint-disable-next-line @next/next/no-img-element -- arbitrary metadata URL
                  <img
                    src={sampleImageUrl}
                    alt="scheda di valutazione"
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  /* …and a neutral document mockup when there is not. */
                  <div
                    className="text-[6px] md:text-[8px] text-gray-300 font-serif leading-tight space-y-2"
                    aria-hidden="true"
                  >
                    <div className="h-1.5 w-3/5 rounded bg-gray-200" />
                    <div className="h-1.5 w-full rounded bg-gray-200" />
                    <div className="h-1.5 w-full rounded bg-gray-200" />
                    <div className="h-1.5 w-4/5 rounded bg-gray-200" />
                    <div className="h-1.5 w-full rounded bg-gray-200" />
                    <div className="h-1.5 w-2/3 rounded bg-gray-200" />
                    <div className="h-1.5 w-full rounded bg-gray-200" />
                    <div className="h-1.5 w-1/2 rounded bg-gray-200" />
                  </div>
                )}

                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-foreground/10 backdrop-blur-[2px]">
                  <span className="bg-white px-5 py-3 rounded-full shadow-2xl text-[10px] font-black uppercase tracking-widest text-secondary-foreground flex items-center gap-2">
                    <EyeIcon className="size-4 text-primary" />
                    Scarica Fac-Simile PDF
                  </span>
                </div>
              </div>
            </div>
          </a>
        </div>
      </div>
    </section>
  );
};

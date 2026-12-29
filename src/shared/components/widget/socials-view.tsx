import { SocialIcon } from "react-social-icons";

export type WidgetSocialViewItem = {
  key: string;
  url: string;
};

interface WidgetSocialViewProps {
  label: string;
  socials: WidgetSocialViewItem[];
  contactEmail?: string | null;
}

/**
 * Pure markup of the sidebar socials widget. Shared by the legacy server
 * widget (which reads Installation settings) and the template Widget sidebar
 * block (which receives the same values in its server snapshot).
 */
export const WidgetSocialView = ({
  label,
  socials,
  contactEmail,
}: WidgetSocialViewProps) => {
  return (
    <div className="w-full bg-white px-6 pt-8 pb-8 shadow-md flex flex-col gap-y-2">
      <h3 className="mb-4 text-sm font-extrabold uppercase">{label}</h3>

      <div className="flex flex-wrap gap-x-4">
        {socials.map((social) => {
          return (
            <SocialIcon
              key={social.key}
              href={social.url}
              network={social.key.toLowerCase()}
              style={{ height: 45, width: 45 }}
              className="p-2 scale-90 hover:scale-[1.02] transition-all duration-500 cursor-pointer"
            />
          );
        })}

        {contactEmail ? (
          <SocialIcon
            href={`mailto:${contactEmail}`}
            network="email"
            style={{ height: 45, width: 45 }}
            className="p-2 scale-90 hover:scale-[1.02] transition-all duration-500 cursor-pointer"
            bgColor="rgb(76, 63, 217)"
          />
        ) : null}
      </div>
    </div>
  );
};

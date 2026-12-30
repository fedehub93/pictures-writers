import {
  ImageIcon,
  ImagesIcon,
  SmileIcon,
  MousePointerClickIcon,
  FormIcon,
  SeparatorHorizontalIcon,
  SearchIcon,
  SquareIcon,
  HeadingIcon,
  TextIcon,
  FileTextIcon,
  NewspaperIcon,
  ShoppingBagIcon,
  MessageSquareQuoteIcon,
  TagIcon,
  ListIcon,
  CopyrightIcon,
  PanelTopIcon,
  MenuIcon,
  PanelRightIcon,
  UserIcon,
  MailIcon,
  type LucideIcon,
} from "lucide-react";

/**
 * Editor sidebar presentation for the registered Puck blocks.
 *
 * Kept in its own module so the icon and label tables can be tested without
 * importing the Puck editor shell. A block's `ComponentConfig.label` takes
 * precedence over `ELEMENT_LABELS`, so the Outline and the palette share one
 * name where the block declares it; a block missing from both tables keeps
 * its raw registry name and the generic square icon.
 */
export const ELEMENT_ICONS: Record<string, LucideIcon> = {
  Container: SquareIcon,
  Heading: HeadingIcon,
  Text: TextIcon,
  Image: ImageIcon,
  Icon: SmileIcon,
  Button: MousePointerClickIcon,
  ActionButton: MousePointerClickIcon,
  AuthorBox: UserIcon,
  PostTerms: TagIcon,
  Newsletter: MailIcon,
  Form: FormIcon,
  Separator: SeparatorHorizontalIcon,
  Brand: TagIcon,
  LinkList: ListIcon,
  Copyright: CopyrightIcon,
  TopBar: PanelTopIcon,
  SearchBar: SearchIcon,
  NavbarBlock: MenuIcon,
  PostBody: FileTextIcon,
  LatestPosts: NewspaperIcon,
  Products: ShoppingBagIcon,
  Reviews: MessageSquareQuoteIcon,
  ProductGallery: ImagesIcon,
  WidgetSidebar: PanelRightIcon,
};

export const ELEMENT_LABELS: Record<string, string> = {
  ActionButton: "Action button",
  AuthorBox: "Author box",
  PostTerms: "Post terms",
  Newsletter: "Newsletter",
  LinkList: "Link list",
  TopBar: "Top bar",
  SearchBar: "Search bar",
  NavbarBlock: "Navbar",
  WidgetSidebar: "Widget sidebar",
};

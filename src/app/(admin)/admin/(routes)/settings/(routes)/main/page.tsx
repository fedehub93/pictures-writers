import { getLocalStorageRoot } from "@/modules/media/server/storage";

import MainSettingsForm from "./_components/main-settings-form";

const MainSettingsPage = () => (
  <MainSettingsForm localRoot={getLocalStorageRoot()} />
);

export default MainSettingsPage;

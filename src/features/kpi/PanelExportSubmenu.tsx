// ⋮ → Export › CSV, the same submenu in every workspace panel menu (Tools
// group, just before Share / Remove).
import { Download, FileSpreadsheet } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";

export function PanelExportSubmenu({
  testId,
  onCsv,
  disabled = false,
}: {
  /** Prefix: `${testId}-export-sub`, `${testId}-export-csv`. */
  testId: string;
  onCsv: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger data-testid={`${testId}-export-sub`} disabled={disabled}>
        <Download size={14} /> {t("panel.exportMenu")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-[170px]" data-testid={`${testId}-export-menu`}>
        <DropdownMenuItem data-testid={`${testId}-export-csv`} onSelect={onCsv}>
          <FileSpreadsheet size={14} /> {t("panel.exportCsvItem")}
        </DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

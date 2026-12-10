; Tauri's finish page has a "Create desktop shortcut" checkbox (the MUI readme slot), ticked by default: start it unticked.
; This file is included above the pages. Silent installs (promote.cmd) still create it on a first install, as Tauri does.
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED

; Uninstall drops the right-click verb the app writes under HKCU. The app re-writes it at start, so an
; upgrade that uninstalls first loses nothing. The Start-at-login Run entry is handled below.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.png\shell\JustMark"
    DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.jpg\shell\JustMark"
    DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.jpeg\shell\JustMark"
    DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.bmp\shell\JustMark"
    DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.gif\shell\JustMark"
    DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.webp\shell\JustMark"
  ${EndIf}
!macroend

; Tauri's uninstall section deletes the HKCU Run value "${PRODUCTNAME}" ("justMark"; value names ignore case, so
; it is the app's Start-at-login "JustMark") unless given /UPDATE, and a GUI upgrade's default "Uninstall before
; installing" runs the old uninstaller without it. So the new installer reads the entry at GUI init (before any
; page, so before that uninstall) and puts it back verbatim after installing; the app re-points it at its start.
; A real uninstall still removes it. Silent installs skip the pages, so they never run the old uninstaller.
Var JustMarkRun
!define MUI_CUSTOMFUNCTION_GUIINIT JustMarkSaveRun
Function JustMarkSaveRun
  ReadRegStr $JustMarkRun HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "JustMark"
FunctionEnd
!macro NSIS_HOOK_POSTINSTALL
  ${If} $JustMarkRun != ""
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "JustMark" $JustMarkRun
  ${EndIf}
!macroend

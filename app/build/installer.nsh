; Turon Gold — o'rnatuvchiga qo'shimcha (electron-builder build/installer.nsh ni o'zi qo'shadi)
; Dastur ichidan yangilanganda (--updated) "Kim uchun o'rnatish" sahifasi qayta so'ralmasin:
; avvalgi o'rnatish qaysi rejimda bo'lsa (faqat men / hamma uchun), o'shanda yangilanadi.
!macro customInstallMode
  ${if} ${isUpdated}
    ${if} $hasPerMachineInstallation == "1"
    ${andIf} $hasPerUserInstallation == "0"
      StrCpy $isForceMachineInstall "1"
    ${else}
      StrCpy $isForceCurrentInstall "1"
    ${endif}
  ${endif}
!macroend

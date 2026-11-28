; SPDX-License-Identifier: AGPL-3.0-only
; Inno Setup script for the Agent DAW Windows installer. Driven by scripts/package-win.ps1,
; which passes /DAppVersion=<semver> and /DPubDir=<self-contained publish dir>.

#define AppName "Agent DAW"
#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef Arch
  #define Arch "x64"
#endif
#ifndef PubDir
  #define PubDir "..\dist\publish-" + Arch
#endif

[Setup]
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Agent One
AppId={{9E5D3F2A-1C4B-4E6A-9B77-4E0A5D6C7B81}
DefaultDirName={autopf}\Agent DAW
DefaultGroupName=Agent DAW
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\Nota.App.exe
OutputDir=..\dist
OutputBaseFilename=Agent-DAW-Setup-{#AppVersion}-{#Arch}
Compression=lzma2
SolidCompression=yes
#if Arch == "arm64"
ArchitecturesAllowed=arm64
ArchitecturesInstallIn64BitMode=arm64
#else
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
#endif
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional icons:"

[Files]
Source: "{#PubDir}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\Agent DAW"; Filename: "{app}\Nota.App.exe"
Name: "{commondesktop}\Agent DAW"; Filename: "{app}\Nota.App.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Nota.App.exe"; Description: "Launch Agent DAW"; Flags: nowait postinstall skipifsilent
; In-app update (AppUpdater): the installer runs /SILENT with /relaunch=1 after "Restart
; now": start Agent DAW again, un-elevated, once the files are in place.
Filename: "{app}\Nota.App.exe"; Flags: nowait runasoriginaluser; Check: RelaunchAfterUpdate

[Code]
function RelaunchAfterUpdate: Boolean;
begin
  Result := WizardSilent and (ExpandConstant('{param:relaunch|0}') = '1');
end;

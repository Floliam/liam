; Inno-Setup-Skript fuer den Werkstatt-Simulator. Wird von WerkstattSim.ps1 -Release
; aufgerufen: ISCC.exe /DSrcDir=<gepacktes Spiel> /DOutDir=<Ziel> /DIconFile=<ico> Installer.iss

#ifndef AppVersion
  #define AppVersion "0.1.0"
#endif

[Setup]
AppId={{6B0E8B7A-3F44-4C1E-9D7B-5A2F0C3E91D4}
AppName=Werkstatt-Simulator
AppVersion={#AppVersion}
AppPublisher=WerkstattSim-Projekt
DefaultDirName={autopf}\Werkstatt-Simulator
DefaultGroupName=Werkstatt-Simulator
DisableProgramGroupPage=yes
OutputDir={#OutDir}
OutputBaseFilename=WerkstattSimulator_Setup_{#AppVersion}
SetupIconFile={#IconFile}
UninstallDisplayIcon={app}\WerkstattSim.exe
Compression=lzma2/max
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequiredOverridesAllowed=dialog
WizardStyle=modern

[Languages]
Name: "german"; MessagesFile: "compiler:Languages\German.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#SrcDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Werkstatt-Simulator"; Filename: "{app}\WerkstattSim.exe"
Name: "{group}\Werkstatt-Simulator deinstallieren"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Werkstatt-Simulator"; Filename: "{app}\WerkstattSim.exe"; Tasks: desktopicon

[Run]
; Laufzeitkomponenten der Unreal Engine (DirectX, Visual C++), falls mitgepackt
Filename: "{app}\Engine\Extras\Redist\en-us\UEPrereqSetup_x64.exe"; Parameters: "/quiet /norestart"; \
  StatusMsg: "Laufzeitkomponenten werden installiert ..."; Flags: skipifdoesntexist waituntilterminated
Filename: "{app}\WerkstattSim.exe"; Description: "{cm:LaunchProgram,Werkstatt-Simulator}"; Flags: nowait postinstall skipifsilent

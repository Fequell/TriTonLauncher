Option Explicit

Dim shell, fso, appDir, batPath, logPath, exitCode, command
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

appDir = fso.GetParentFolderName(WScript.ScriptFullName)
batPath = appDir & "\START-TRITON.bat"
logPath = appDir & "\triton-install.log"

If Not fso.FileExists(appDir & "\package.json") Or Not fso.FileExists(batPath) Then
  MsgBox "TriTon Launcher files are incomplete. Extract the entire ZIP archive into a new folder.", vbCritical, "TriTon Launcher"
  WScript.Quit 10
End If

command = Chr(34) & batPath & Chr(34)
' Show the setup window while installing; the batch file closes itself after Electron starts.
exitCode = shell.Run(command, 1, True)

If exitCode <> 0 Then
  Select Case exitCode
    Case 11, 12
      MsgBox "Node.js and npm are required. Install the current Node.js LTS from https://nodejs.org/ and try again.", vbExclamation, "TriTon Launcher"
    Case 20, 21, 22
      MsgBox "Installation failed. The detailed log will open in Notepad. Please send its contents.", vbCritical, "TriTon Launcher"
      If fso.FileExists(logPath) Then shell.Run "notepad.exe " & Chr(34) & logPath & Chr(34), 1, False
    Case Else
      MsgBox "TriTon Launcher could not start. Error code: " & exitCode & ".", vbCritical, "TriTon Launcher"
  End Select
End If

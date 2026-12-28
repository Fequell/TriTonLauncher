Option Explicit
Dim shell, fso, appDir, command
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)
If Not fso.FileExists(appDir & "\package.json") Then
  MsgBox "package.json was not found. Extract the complete TriTon Launcher folder.", vbCritical, "TriTon Launcher"
  WScript.Quit 1
End If
If fso.FileExists(appDir & "\node_modules\electron\dist\electron.exe") Then
  command = "cmd.exe /c cd /d """ & appDir & """ && npm start"
Else
  command = "cmd.exe /c cd /d """ & appDir & """ && npm install && npm start"
End If
shell.Run command, 0, False

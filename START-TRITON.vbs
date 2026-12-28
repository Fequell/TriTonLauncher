Option Explicit

Dim shell, fso, appDir, batPath, exitCode, command
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

appDir = fso.GetParentFolderName(WScript.ScriptFullName)
batPath = appDir & "\START-TRITON.bat"

If Not fso.FileExists(appDir & "\package.json") Or Not fso.FileExists(batPath) Then
  MsgBox "TriTon Launcher files are incomplete. Extract the entire ZIP archive into a new folder.", vbCritical, "TriTon Launcher"
  WScript.Quit 10
End If

command = Chr(34) & batPath & Chr(34)
exitCode = shell.Run(command, 0, True)

If exitCode <> 0 Then
  Select Case exitCode
    Case 11, 12
      MsgBox "Node.js LTS is missing. Install it from https://nodejs.org/ and then start TriTon Launcher again.", vbExclamation, "TriTon Launcher"
    Case 20, 21, 22
      MsgBox "Could not install the Electron runtime. Check your internet connection, then delete the node_modules folder in the launcher directory and try again.", vbCritical, "TriTon Launcher"
    Case Else
      MsgBox "TriTon Launcher could not start. Error code: " & exitCode & ". Make sure you extracted the complete ZIP archive.", vbCritical, "TriTon Launcher"
  End Select
End If

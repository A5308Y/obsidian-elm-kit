module Kit.Config exposing (cls, name, prefix)

{-| Stands in for the `Kit.Config` a plugin's build writes, so the kit's own Elm
modules compile and test. A plugin never sees this file.
-}


prefix : String
prefix =
    "kit"


name : String
name =
    "Kit"


cls : String -> String
cls suffix =
    prefix ++ "-" ++ suffix

module Kit.Ui exposing
    ( Key(..)
    , boolAttribute
    , cls
    , flat
    , iconLabel
    , keyDecoder
    , labelled
    , matches
    , maybeList
    , maybeView
    , moreToggle
    , onEnter
    , onKeyDown
    , onModEnter
    , onPointer
    , plural
    , preventDefaultOn
    , preventMouseDown
    , srOnly
    , timer
    , uniqueSorted
    )

{-| View helpers every surface shares.

Keyboard handling goes through `Key` rather than raw event strings, so a view
matches on the keys it actually handles and the compiler lists the rest.

Class and event names carry the plugin's prefix (`Kit.Config`, written by the
build from `obsidian-elm.config.mjs`), so two plugins never style each other.

-}

import Html exposing (Html, label, span, text)
import Html.Attributes exposing (attribute, class, classList)
import Html.Events exposing (custom, on, onClick)
import Json.Decode as Decode exposing (Decoder)
import Kit.Config as Config
import Set


{-| A class name with the plugin's prefix: `cls "row"` is `dg-row`.
-}
cls : String -> String
cls =
    Config.cls


{-| A button that should look like text, a link or an icon. Obsidian paints every
`<button>` with a surface that outranks a single-class reset; `base.css` carries
the reset with the `!important` it needs.
-}
flat : Html.Attribute msg
flat =
    class (cls "flat-button")


{-| The keys a view acts on. Everything else is `OtherKey`.
-}
type Key
    = ArrowDown
    | ArrowUp
    | Enter
    | Escape
    | Backspace
    | Delete
    | Character String
    | OtherKey


keyDecoder : Decoder Key
keyDecoder =
    Decode.field "key" Decode.string |> Decode.map fromEventKey


fromEventKey : String -> Key
fromEventKey raw =
    case raw of
        "ArrowDown" ->
            ArrowDown

        "ArrowUp" ->
            ArrowUp

        "Enter" ->
            Enter

        "Escape" ->
            Escape

        "Backspace" ->
            Backspace

        "Delete" ->
            Delete

        _ ->
            if String.length raw == 1 then
                Character (String.toLower raw)

            else
                OtherKey


onKeyDown : (Key -> msg) -> Html.Attribute msg
onKeyDown toMessage =
    on "keydown" (Decode.map toMessage keyDecoder)


{-| Runs a message on Enter and leaves every other key alone.
-}
onEnter : { enter : msg, ignore : msg } -> Html.Attribute msg
onEnter handlers =
    on "keydown"
        (Decode.map
            (\key ->
                if key == Enter then
                    handlers.enter

                else
                    handlers.ignore
            )
            keyDecoder
        )


{-| ⌘/Ctrl+Enter, the chord that saves a multi-line field without leaving it.

Obsidian's keymap takes ⌘+Enter before a field sees the key press, so the host
delivers the chord as a `<prefix>-mod-enter` event instead; the view or modal must
route it (`modEnter: true`, or `routeModEnter`).

-}
onModEnter : msg -> Html.Attribute msg
onModEnter save =
    on (cls "mod-enter") (Decode.succeed save)


preventDefaultOn : String -> msg -> Html.Attribute msg
preventDefaultOn eventName message =
    custom eventName (Decode.succeed { message = message, stopPropagation = False, preventDefault = True })


{-| Keeps a click on a suggestion from blurring the input before the choice lands.
-}
preventMouseDown : msg -> Html.Attribute msg
preventMouseDown message =
    custom "mousedown" (Decode.succeed { message = message, stopPropagation = False, preventDefault = True })


{-| A click that reports where it happened, so the host can place a menu there.
-}
onPointer : (Float -> Float -> msg) -> Html.Attribute msg
onPointer toMessage =
    custom "click"
        (Decode.map2
            (\x y -> { message = toMessage x y, stopPropagation = True, preventDefault = True })
            (Decode.field "clientX" Decode.float)
            (Decode.field "clientY" Decode.float)
        )


{-| A case-insensitive substring match against any of a row's searchable fields.
-}
matches : String -> List String -> Bool
matches query candidates =
    let
        needle =
            String.toLower (String.trim query)
    in
    String.isEmpty needle || List.any (String.toLower >> String.contains needle) candidates


uniqueSorted : List String -> List String
uniqueSorted values =
    values |> Set.fromList |> Set.toList |> List.sort


maybeView : Maybe a -> (a -> Html msg) -> Html msg
maybeView maybeValue render =
    Maybe.map render maybeValue |> Maybe.withDefault (text "")


maybeList : Maybe a -> (a -> b) -> List b
maybeList maybeValue render =
    Maybe.map (render >> List.singleton) maybeValue |> Maybe.withDefault []


{-| Shows and hides what a view's one bar leaves out (`.is-controls-open` on the view's
root, see "ONE BAR PER VIEW" in `base.css`). `active` counts the filters that are on
behind it, so a hidden one is still told.
-}
moreToggle : { open : Bool, active : Int } -> msg -> Html msg
moreToggle { open, active } toggle =
    Html.button
        [ classList [ ( cls "more-toggle", True ), ( "is-active", open ) ]
        , attribute "aria-expanded" (boolAttribute open)
        , onClick toggle
        ]
        [ text "More"
        , if active > 0 then
            span [ class (cls "more-count") ] [ text (" (" ++ String.fromInt active ++ ")") ]

          else
            text ""
        ]


boolAttribute : Bool -> String
boolAttribute value =
    if value then
        "true"

    else
        "false"


plural : Int -> String -> String
plural count noun =
    String.fromInt count
        ++ " "
        ++ noun
        ++ (if count == 1 then
                ""

            else
                "s"
           )


{-| `m:ss`, with a leading minus once a budget has been overrun.
-}
timer : Int -> String
timer seconds =
    let
        absolute =
            abs seconds
    in
    (if seconds < 0 then
        "−"

     else
        ""
    )
        ++ String.fromInt (absolute // 60)
        ++ ":"
        ++ String.padLeft 2 '0' (String.fromInt (modBy 60 absolute))


{-| Text only screen readers see. Obsidian turns every `aria-label` and `title`
into a hover tooltip, so accessible names are given as hidden text instead.
-}
srOnly : String -> Html msg
srOnly name =
    span [ class (cls "sr-only") ] [ text name ]


{-| The content of an icon-only button: the icon, hidden from screen readers,
and its name, hidden from sight.
-}
iconLabel : String -> String -> List (Html msg)
iconLabel icon name =
    [ span [ attribute "aria-hidden" "true" ] [ text icon ], srOnly name ]


{-| Names a control that has no visible label of its own, without a tooltip. The
wrapping label takes no space in the layout (`display: contents`), so a CSS rule
written as `parent > input` must also allow `parent > .<prefix>-labelled > input`.
-}
labelled : String -> Html msg -> Html msg
labelled name control =
    label [ class (cls "labelled") ] [ srOnly name, control ]

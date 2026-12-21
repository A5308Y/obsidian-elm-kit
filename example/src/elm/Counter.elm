port module Counter exposing (main)

import Browser
import Html exposing (Html, button, div, p, text)
import Html.Attributes exposing (class)
import Html.Events exposing (onClick)
import Json.Decode as Decode exposing (Decoder, Value)
import Json.Encode as Encode
import Kit.Host as Host
import Kit.Ui as Ui


port counterToHost : Value -> Cmd msg


port counterFromHost : (Value -> msg) -> Sub msg


type alias Model =
    { count : Int
    , saved : Int
    , requests : Host.Requests String
    , error : Maybe String
    , closed : Bool
    }


type Msg
    = Increment
    | Save
    | Reset
    | GotHost Value


main : Program Value Model Msg
main =
    Browser.element
        { init = init
        , update = update
        , view = view
        , subscriptions = subscriptions
        }


init : Value -> ( Model, Cmd Msg )
init flags =
    let
        count =
            Decode.decodeValue (Decode.field "count" Decode.int) flags |> Result.withDefault 0
    in
    ( { count = count, saved = count, requests = Host.noRequests, error = Nothing, closed = False }, Cmd.none )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Increment ->
            ( { model | count = model.count + 1 }, Cmd.none )

        Save ->
            send "save" [ ( "count", Encode.int model.count ) ] model

        Reset ->
            send "reset" [] model

        GotHost value ->
            if Host.isClosing value then
                ( { model | closed = True }, Cmd.none )

            else
                case Decode.decodeValue hostEvent value of
                    Ok (Saved count) ->
                        ( { model | count = count, saved = count }, Cmd.none )

                    Ok (Finished outcome) ->
                        let
                            ( _, requests ) =
                                Host.resolve outcome.requestId model.requests
                        in
                        case outcome.result of
                            Ok _ ->
                                ( { model | requests = requests, error = Nothing }, Cmd.none )

                            Err error ->
                                ( { model | requests = requests, error = Just error }, Cmd.none )

                    Err _ ->
                        ( model, Cmd.none )


send : String -> List ( String, Value ) -> Model -> ( Model, Cmd Msg )
send kind fields model =
    let
        ( id, requests ) =
            Host.issue kind model.requests
    in
    ( { model | requests = requests }
    , counterToHost (Host.envelope id (Encode.object (( "type", Encode.string kind ) :: fields)))
    )


type HostEvent
    = Saved Int
    | Finished Host.Outcome


hostEvent : Decoder HostEvent
hostEvent =
    Decode.field "type" Decode.string
        |> Decode.andThen
            (\kind ->
                case kind of
                    "saved" ->
                        Decode.map Saved (Decode.field "count" Decode.int)

                    "command-result" ->
                        Decode.map Finished Host.outcomeDecoder

                    _ ->
                        Decode.fail ("Unknown event " ++ kind)
            )


subscriptions : Model -> Sub Msg
subscriptions model =
    if model.closed then
        Sub.none

    else
        counterFromHost GotHost


view : Model -> Html Msg
view model =
    div [ class (Ui.cls "view") ]
        [ p [] [ text ("Count: " ++ String.fromInt model.count ++ " (saved: " ++ String.fromInt model.saved ++ ")") ]
        , button [ Ui.flat, onClick Increment ] (Ui.iconLabel "+" "Add one")
        , button [ class "mod-cta", onClick Save, Ui.onModEnter Save ] [ text "Save" ]
        , button [ onClick Reset ] [ text "Reset" ]
        , Ui.maybeView model.error (\error -> p [ class (Ui.cls "error") ] [ text error ])
        ]

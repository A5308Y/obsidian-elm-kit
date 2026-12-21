module HostTest exposing (suite)

import Expect
import Json.Decode as Decode
import Json.Encode as Encode
import Kit.Date
import Kit.Host as Host
import Kit.Ui as Ui
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Kit"
        [ describe "Host"
            [ test "an envelope carries the protocol version, the request id and the command" <|
                \_ ->
                    let
                        ( id, _ ) =
                            Host.issue "work" Host.noRequests
                    in
                    Host.envelope id (Encode.object [ ( "type", Encode.string "save" ) ])
                        |> Encode.encode 0
                        |> Expect.equal """{"protocolVersion":2,"requestId":"1","command":{"type":"save"}}"""
            , test "an outcome finishes the request it answers, once" <|
                \_ ->
                    let
                        ( _, requests ) =
                            Host.issue "first" Host.noRequests

                        ( second, waiting ) =
                            Host.issue "second" requests

                        result =
                            Decode.decodeString Host.outcomeDecoder """{"type":"command-result","requestId":"2","ok":true,"value":5}"""
                    in
                    case result of
                        Ok outcome ->
                            let
                                ( work, rest ) =
                                    Host.resolve outcome.requestId waiting

                                ( again, _ ) =
                                    Host.resolve second rest
                            in
                            Expect.equal ( work, again, Host.pending rest ) ( Just "second", Nothing, [ "first" ] )

                        Err error ->
                            Expect.fail (Decode.errorToString error)
            , test "a failure without a message still reads as one" <|
                \_ ->
                    Decode.decodeString Host.outcomeDecoder """{"requestId":"1","ok":false}"""
                        |> Result.map .result
                        |> Expect.equal (Ok (Err "That didn't work."))
            , test "closed is recognised" <|
                \_ ->
                    Expect.equal
                        ( Host.isClosing (Encode.object [ ( "type", Encode.string "closed" ) ])
                        , Host.isClosing (Encode.object [ ( "type", Encode.string "snapshot" ) ])
                        )
                        ( True, False )
            ]
        , describe "Ui"
            [ test "classes carry the prefix" <|
                \_ -> Expect.equal (Ui.cls "flat-button") "kit-flat-button"
            , test "timers count past zero with a minus" <|
                \_ -> Expect.equal ( Ui.timer 65, Ui.timer -5 ) ( "1:05", "−0:05" )
            ]
        , describe "Date"
            [ test "days and times read the German way" <|
                \_ ->
                    Expect.equal
                        ( Kit.Date.display "2026-11-26", Kit.Date.display "2026-11-26T08:30:00Z", Kit.Date.display "soon" )
                        ( "26.11.2026", "26.11.2026 08:30", "soon" )
            ]
        ]

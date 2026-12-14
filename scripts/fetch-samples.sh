#!/usr/bin/env bash
# Downloads the instrument samples into public/samples. They come from the FluidR3_GM soundfont
# (Frank Wen, MIT licence) as converted to MP3 by the midi-js-soundfonts projects. Pitched
# instruments are sampled every three semitones; the engine re-pitches the nearest one.
set -euo pipefail
cd "$(dirname "$0")/.."
out=public/samples
gleitz=https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM
perc=https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/percussion-mp3
names=(C Db D Eb E F Gb G Ab A Bb B)
note() { echo "${names[$(($1 % 12))]}$(($1 / 12 - 1))"; }
get() { # instrument folder, local folder, MIDI notes…
	local src=$1 dir=$2; shift 2
	mkdir -p "$out/$dir"
	for m in "$@"; do curl -fsSL -o "$out/$dir/$m.mp3" "$src/$(note "$m").mp3"; done
}
get "$gleitz/acoustic_bass-mp3" bass 31 34 37 40 43 46 49 52 55
get "$gleitz/acoustic_grand_piano-mp3" piano 52 55 58 61 64 67 70 73 76
get "$gleitz/acoustic_guitar_steel-mp3" guitar 49 52 55 58 61 64 67
get "$gleitz/banjo-mp3" banjo 52 55 58 61 64 67 70
get "$gleitz/tuba-mp3" tuba 31 34 37 40 43 46 49 52 55
mkdir -p "$out/drums"
curl -fsSL -o "$out/drums/kick.mp3" "$perc/C2.mp3"
curl -fsSL -o "$out/drums/snare.mp3" "$perc/D2.mp3"
curl -fsSL -o "$out/drums/hat.mp3" "$perc/Ab2.mp3"
curl -fsSL -o "$out/drums/ride.mp3" "$perc/Eb3.mp3"
curl -fsSL -o "$out/drums/hat-closed.mp3" "$perc/Gb2.mp3"
curl -fsSL -o "$out/drums/hat-open.mp3" "$perc/Bb2.mp3"
curl -fsSL -o "$out/drums/crash.mp3" "$perc/Db3.mp3"

# Latin and street-dance sounds, from the same soundfont.
get "$gleitz/electric_bass_finger-mp3" ebass 31 34 37 40 43 46 49 52 55
get "$gleitz/electric_piano_1-mp3" keys 52 55 58 61 64 67 70 73 76
get "$gleitz/synth_bass_1-mp3" sbass 31 34 37 40 43 46 49 52 55
mkdir -p "$out/perc"
latin=(cowbell:Ab3 clave:Eb5 conga-slap:D4 conga-open:Eb4 conga-low:E4 bongo-hi:C4 bongo-low:Db4
	guiro-short:Db5 guiro-long:D5 cabasa:A4 timbale:F4 sidestick:Db2 clap:Eb2 esnare:E2 maracas:Bb4)
for pair in "${latin[@]}"; do curl -fsSL -o "$out/perc/${pair%%:*}.mp3" "$perc/${pair##*:}.mp3"; done

# The hi-hats are recordings of a real pair: Big Rusty Drums by Karoryfer Samples (CC0). The close
# and overhead microphones are mixed, and a limiter takes the spike off the stick hit, so the hats
# can sit loud enough in the band to be heard keeping time.
rusty=https://raw.githubusercontent.com/sfzinstruments/karoryfer.big-rusty-drums/main/Samples/hihat_14
tmp_hat=$(mktemp -d)
hat() { # name, seconds, folder, file, limiter input gain, limiter ceiling
	local name=$1 secs=$2 folder=$3 file=$4 gain=$5 limit=$6
	for mic in cl oh; do curl -fsSL -o "$tmp_hat/$mic.flac" "$rusty/$folder/$mic/$file.flac"; done
	ffmpeg -v error -y -i "$tmp_hat/cl.flac" -i "$tmp_hat/oh.flac" -filter_complex \
		"amix=inputs=2:normalize=0,aformat=channel_layouts=mono,atrim=0:$secs,alimiter=level_in=$gain:limit=$limit:attack=0.3:release=40:level=false,afade=t=out:st=$(awk "BEGIN{printf \"%.2f\", $secs - 0.2}"):d=0.2" \
		-ar 44100 -b:a 160k "$out/drums/$name.mp3"
}
hat hat 0.5 chik ht_chik_vl4_rr1 2.5 0.9
hat hat-closed 0.5 cl ht_cl_vl5_rr1 1.2 0.5
hat hat-closed-soft 0.5 cl ht_cl_vl3_rr1 3 0.5
hat hat-open 1.6 ho ht_ho_vl3_rr1 1.3 0.5

# The bass drum is from the same kit. As recorded nearly all of it is below 200 Hz, which phone and
# laptop speakers don't play, so the low boom is turned down and the knock of the drum and the click
# of the beater are brought up: it then reads as a bass drum on any speaker.
kick_src=https://raw.githubusercontent.com/sfzinstruments/karoryfer.big-rusty-drums/main/Samples/kick_24/kick
for mic in kick oh; do curl -fsSL -o "$tmp_hat/k-$mic.flac" "$kick_src/$mic/k_vl10_rr1.flac"; done
ffmpeg -v error -y -i "$tmp_hat/k-kick.flac" -i "$tmp_hat/k-oh.flac" -filter_complex \
	"amix=inputs=2:normalize=0,aformat=channel_layouts=mono,atrim=0:0.5,highpass=f=70,lowshelf=f=140:g=-12,equalizer=f=320:width_type=o:width=1.6:g=8,highshelf=f=1500:g=16,alimiter=level_in=6:limit=0.9:attack=1:release=50:level=false,afade=t=out:st=0.3:d=0.2" \
	-ar 44100 -b:a 160k "$out/drums/kick.mp3"

# The spoken counts are made with the macOS voice Samantha. Apple licenses its system voices for
# personal, non-commercial use: record or license a voice before the app is sold.
tmp=$(mktemp -d)
i=1
for w in one two three four five six seven eight; do
	say -v Samantha -r 210 -o "$tmp/$i.aiff" "$w"
	mkdir -p "$out/count"
	ffmpeg -v error -y -i "$tmp/$i.aiff" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5" -ar 44100 -ac 1 -b:a 96k "$out/count/$i.mp3"
	i=$((i + 1))
done
# "and", for the counts between the beats. Said a little faster: there is less room for it.
say -v Samantha -r 230 -o "$tmp/and.aiff" "and"
# "e" and "a", for counting sixteenths: "one e and a".
for pair in e:ee a:uh; do
	say -v Samantha -r 230 -o "$tmp/${pair%%:*}.aiff" "${pair##*:}"
	ffmpeg -v error -y -i "$tmp/${pair%%:*}.aiff" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5" -ar 44100 -ac 1 -b:a 96k "$out/count/${pair%%:*}.mp3"
done
ffmpeg -v error -y -i "$tmp/and.aiff" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5" -ar 44100 -ac 1 -b:a 96k "$out/count/and.mp3"


import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    AttachmentBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ComponentType,
    parseEmoji
} from 'discord.js';

import { createCanvas } from '@napi-rs/canvas';

const PINK = '#E6A8D7';

function getEmoji(value) {
    const parsed = parseEmoji(value);

    if (parsed?.id) {
        return {
            id: parsed.id,
            name: parsed.name,
            animated: parsed.animated
        };
    }

    return value;
}

function getReactionEmoji(value) {
    const parsed = parseEmoji(value);
    return parsed?.id || value;
}

function createCommand() {
    const command = new SlashCommandBuilder()
        .setName('live-voting')
        .setDescription('Create an RSS/KUV live voting poll')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option.setName('title')
                .setDescription('Voting poll title')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('style')
                .setDescription('How members will vote')
                .setRequired(true)
                .addChoices(
                    { name: 'Buttons', value: 'buttons' },
                    { name: 'Reactions', value: 'reactions' }
                )
        )
        .addIntegerOption(option =>
            option.setName('duration')
                .setDescription('Voting duration in minutes')
                .setMinValue(1)
                .setMaxValue(1440)
                .setRequired(true)
        );

    for (let i = 1; i <= 10; i++) {
        const required = i <= 2;

        command.addStringOption(option =>
            option.setName(`option${i}`)
                .setDescription(`Voting option ${i}`)
                .setMaxLength(80)
                .setRequired(required)
        );

        command.addStringOption(option =>
            option.setName(`emoji${i}`)
                .setDescription(`Emoji for option ${i}`)
                .setMaxLength(100)
                .setRequired(required)
        );
    }

    return command;
}

async function createVotingPoster(title, options, votes, ended = false) {
    const canvas = createCanvas(1200, 1000);
    const ctx = canvas.getContext('2d');

    const total = votes.reduce((a, b) => a + b, 0);

    const background = ctx.createLinearGradient(0, 0, 1200, 1000);
    background.addColorStop(0, '#28152B');
    background.addColorStop(1, '#75456D');

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1200, 1000);

    ctx.fillStyle = PINK;
    ctx.font = 'bold 34px Arial';
    ctx.fillText('RSS / KUV', 65, 75);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 58px Arial';
    ctx.fillText(ended ? 'VOTING RESULTS' : 'LIVE VOTING', 65, 155);

    ctx.font = 'bold 30px Arial';
    ctx.fillText(title.slice(0, 45), 65, 220);

    ctx.fillStyle = '#F5DCEC';
    ctx.font = '24px Arial';
    ctx.fillText(`${total} TOTAL VOTES`, 65, 275);

    const rowHeight = 57;

    for (let i = 0; i < options.length; i++) {
        const y = 330 + i * rowHeight;
        const percentage = total
            ? Math.round((votes[i] / total) * 100)
            : 0;

        const parsed = parseEmoji(options[i].emoji);
        const emojiLabel = parsed?.id
            ? `:${parsed.name}:`
            : options[i].emoji;

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 21px Arial';
        ctx.fillText(
            `${emojiLabel} ${options[i].name}`.slice(0, 48),
            65,
            y
        );

        ctx.fillStyle = '#493348';
        ctx.fillRect(65, y + 10, 800, 13);

        ctx.fillStyle = PINK;
        ctx.fillRect(65, y + 10, 800 * percentage / 100, 13);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 19px Arial';
        ctx.fillText(
            `${votes[i]} votes • ${percentage}%`,
            890,
            y + 21
        );
    }

    ctx.fillStyle = PINK;
    ctx.font = 'bold 24px Arial';
    ctx.fillText(
        ended ? 'RSS / KUV • FINAL RESULTS' : 'RSS / KUV • VOTE NOW',
        65,
        950
    );

    return canvas.toBuffer('image/png');
}

function createButtons(options, pollId) {
    const rows = [];

    for (let start = 0; start < options.length; start += 5) {
        const row = new ActionRowBuilder();

        options.slice(start, start + 5).forEach((option, offset) => {
            const index = start + offset;

            row.addComponents(
                new ButtonBuilder()
                    .setCustomId(`livevote_${pollId}_${index}`)
                    .setLabel(option.name.slice(0, 80))
                    .setEmoji(getEmoji(option.emoji))
                    .setStyle(ButtonStyle.Secondary)
            );
        });

        rows.push(row);
    }

    return rows;
}

export default {
    data: createCommand(),

    async execute(interaction) {
        if (!interaction.memberPermissions?.has(
            PermissionFlagsBits.Administrator
        )) {
            return interaction.reply({
                content: 'Only administrators can create voting polls.',
                ephemeral: true
            });
        }

        const title = interaction.options.getString('title');
        const style = interaction.options.getString('style');
        const duration = interaction.options.getInteger('duration');

        const options = [];

        for (let i = 1; i <= 10; i++) {
            const name = interaction.options.getString(`option${i}`);
            const emoji = interaction.options.getString(`emoji${i}`);

            if (!name && !emoji) continue;

            if (!name || !emoji) {
                return interaction.reply({
                    content: `Please provide both option${i} and emoji${i}.`,
                    ephemeral: true
                });
            }

            options.push({ name, emoji });
        }

        if (options.length < 2) {
            return interaction.reply({
                content: 'You need at least 2 voting options.',
                ephemeral: true
            });
        }

        const names = options.map(o => o.name.toLowerCase());

        if (new Set(names).size !== names.length) {
            return interaction.reply({
                content: 'Each option must have a different name.',
                ephemeral: true
            });
        }

        await interaction.deferReply({ ephemeral: true });

        const pollId = Date.now().toString();
        const votes = options.map(() => 0);
        const voters = new Set();

        const poster = await createVotingPoster(title, options, votes);

        const embed = new EmbedBuilder()
            .setColor(PINK)
            .setTitle('RSS / KUV — LIVE VOTING')
            .setDescription(
                `**${title}**\n\n` +
                options.map(o =>
                    `${o.emoji} **${o.name}**`
                ).join('\n\n') +
                `\n\nVoting ends in **${duration} minutes**.`
            )
            .setImage('attachment://voting.png')
            .setFooter({ text: 'RSS / KUV • Live Voting' });

        const message = await interaction.channel.send({
            embeds: [embed],
            files: [
                new AttachmentBuilder(poster, {
                    name: 'voting.png'
                })
            ],
            components: style === 'buttons'
                ? createButtons(options, pollId)
                : []
        });

        async function updatePoll() {
            const total = votes.reduce((a, b) => a + b, 0);

            const updatedPoster = await createVotingPoster(
                title,
                options,
                votes
            );

            const updatedEmbed = EmbedBuilder.from(embed)
                .setDescription(
                    `**${title}**\n\n` +
                    options.map((o, i) => {
                        const percentage = total
                            ? Math.round(votes[i] / total * 100)
                            : 0;

                        return `${o.emoji} **${o.name}** — ${votes[i]} votes (${percentage}%)`;
                    }).join('\n\n') +
                    `\n\n**Total votes:** ${total}`
                );

            await message.edit({
                embeds: [updatedEmbed],
                files: [
                    new AttachmentBuilder(updatedPoster, {
                        name: 'voting.png'
                    })
                ],
                attachments: []
            });
        }

        function recordVote(userId, index) {
            if (voters.has(userId)) return false;

            voters.add(userId);
            votes[index]++;

            return true;
        }

        let collector;

        if (style === 'buttons') {
            collector = message.createMessageComponentCollector({
                componentType: ComponentType.Button,
                time: duration * 60 * 1000
            });

            collector.on('collect', async button => {
                const parts = button.customId.split('_');

                if (
                    parts[0] !== 'livevote' ||
                    parts[1] !== pollId
                ) return;

                const index = Number(parts[2]);

                if (
                    !Number.isInteger(index) ||
                    index < 0 ||
                    index >= options.length
                ) return;

                const success = recordVote(button.user.id, index);

                await button.reply({
                    content: success
                        ? `Your vote for ${options[index].emoji} **${options[index].name}** has been counted!`
                        : 'You have already voted in this poll.',
                    ephemeral: true
                });

                if (success) await updatePoll();
            });
        } else {
            for (const option of options) {
                await message.react(getReactionEmoji(option.emoji));
            }

            collector = message.createReactionCollector({
                time: duration * 60 * 1000
            });

            collector.on('collect', async (reaction, user) => {
                if (user.bot) return;

                const index = options.findIndex(option =>
                    getReactionEmoji(option.emoji) ===
                    (reaction.emoji.id || reaction.emoji.name)
                );

                if (index === -1) return;

                const success = recordVote(user.id, index);

                if (success) await updatePoll();
            });
        }

        await interaction.editReply({
            content: 'Your RSS/KUV voting poll has been created!'
        });

        collector.on('end', async () => {
            const total = votes.reduce((a, b) => a + b, 0);
            const highest = Math.max(...votes);

            const winners = options.filter(
                (_, i) => votes[i] === highest
            );

            const finalPoster = await createVotingPoster(
                title,
                options,
                votes,
                true
            );

            const results = new EmbedBuilder()
                .setColor(PINK)
                .setTitle('RSS / KUV — VOTING ENDED')
                .setDescription(
                    `**${title}**\n\n` +
                    options.map((o, i) =>
                        `${o.emoji} **${o.name}** — ${votes[i]} votes`
                    ).join('\n\n') +
                    `\n\n**Total votes:** ${total}` +
                    `\n\n**Winner:** ${
                        highest === 0
                            ? 'No votes'
                            : winners.map(w => `${w.emoji} ${w.name}`).join(', ')
                    }`
                )
                .setImage('attachment://voting.png');

            await message.edit({
                embeds: [results],
                files: [
                    new AttachmentBuilder(finalPoster, {
                        name: 'voting.png'
                    })
                ],
                attachments: [],
                components: []
            });
        });
    }
};

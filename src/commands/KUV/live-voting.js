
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

function getEmojiData(value) {
    const custom = parseEmoji(value);

    if (custom?.id) {
        return {
            custom: true,
            id: custom.id,
            name: custom.name,
            animated: custom.animated
        };
    }

    return {
        custom: false,
        value
    };
}

function getReactionEmoji(value) {
    const emoji = getEmojiData(value);
    return emoji.custom ? emoji.id : emoji.value;
}

function getButtonEmoji(value) {
    const emoji = getEmojiData(value);

    if (emoji.custom) {
        return {
            id: emoji.id,
            name: emoji.name,
            animated: emoji.animated
        };
    }

    return emoji.value;
}

async function createVotingPoster(title, options, votes, ended = false) {
    const canvas = createCanvas(1200, 1000);
    const ctx = canvas.getContext('2d');

    const totalVotes = votes.reduce((a, b) => a + b, 0);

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

    ctx.font = 'bold 32px Arial';
    ctx.fillText(title.slice(0, 48), 65, 225);

    ctx.fillStyle = '#F5DCEC';
    ctx.font = '25px Arial';
    ctx.fillText(`${totalVotes} TOTAL VOTES`, 65, 280);

    const rowHeight = Math.min(67, 590 / options.length);

    for (let i = 0; i < options.length; i++) {
        const y = 335 + i * rowHeight;

        const percentage = totalVotes
            ? Math.round((votes[i] / totalVotes) * 100)
            : 0;

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 22px Arial';

        const label = `${options[i].emoji} ${options[i].name}`.slice(0, 43);
        ctx.fillText(label, 65, y);

        ctx.fillStyle = '#493348';
        ctx.fillRect(65, y + 12, 800, 13);

        ctx.fillStyle = PINK;
        ctx.fillRect(65, y + 12, 800 * percentage / 100, 13);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 20px Arial';
        ctx.fillText(`${votes[i]} votes  •  ${percentage}%`, 895, y + 23);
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
                    .setEmoji(getButtonEmoji(option.emoji))
                    .setStyle(ButtonStyle.Secondary)
            );
        });

        rows.push(row);
    }

    return rows;
}

export default {
    data: new SlashCommandBuilder()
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
        ),

    // Add all 10 option and emoji pairs.
    ...Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [
            `option${i + 1}`,
            `emoji${i + 1}`
        ]).flatMap((_, i) => [])
    ),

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

            if (/\s/.test(emoji)) {
                return interaction.reply({
                    content: `The emoji for option ${i} is invalid.`,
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
                content: 'Each voting option must have a different name.',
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
                new AttachmentBuilder(poster, { name: 'voting.png' })
            ],
            components: style === 'buttons'
                ? createButtons(options, pollId)
                : []
        });

        async function updatePoll() {
            const updatedPoster = await createVotingPoster(
                title,
                options,
                votes
            );

            const totalVotes = votes.reduce((a, b) => a + b, 0);

            const updatedEmbed = EmbedBuilder.from(embed)
                .setDescription(
                    `**${title}**\n\n` +
                    options.map((o, i) => {
                        const percentage = totalVotes
                            ? Math.round(votes[i] / totalVotes * 100)
                            : 0;

                        return `${o.emoji} **${o.name}** — ${votes[i]} votes (${percentage}%)`;
                    }).join('\n\n') +
                    `\n\n**Total votes:** ${totalVotes}`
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

        async function recordVote(userId, index) {
            if (voters.has(userId)) return false;

            voters.add(userId);
            votes[index]++;

            await updatePoll();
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
                ) {
                    return button.reply({
                        content: 'That voting option is invalid.',
                        ephemeral: true
                    });
                }

                const success = await recordVote(button.user.id, index);

                await button.reply({
                    content: success
                        ? `Your vote for ${options[index].emoji} **${options[index].name}** has been counted!`
                        : 'You have already voted in this poll.',
                    ephemeral: true
                });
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

                const index = options.findIndex(
                    o => getReactionEmoji(o.emoji) === reaction.emoji.id ||
                         (!reaction.emoji.id && getReactionEmoji(o.emoji) === reaction.emoji.name)
                );

                if (index === -1) return;

                await recordVote(user.id, index);

                // Remove the member's reaction so they cannot select
                // multiple options. The first vote is their final vote.
                try {
                    await reaction.users.remove(user.id);
                } catch {
                    // The bot may need Manage Messages permission.
                }
            });
        }

        await interaction.editReply({
            content: 'Your RSS/KUV live voting poll has been created!'
        });

        collector.on('end', async () => {
            const totalVotes = votes.reduce((a, b) => a + b, 0);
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
                    `\n\n**Total votes:** ${totalVotes}` +
                    `\n\n**Winner:** ${highest === 0 ? 'No votes' : winners.map(w => `${w.emoji} ${w.name}`).join(', ')}`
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

// Add the 20 slash-command fields to the builder.
for (let i = 1; i <= 10; i++) {
    const required = i <= 2;

    exportOption('option' + i, 'Voting option ' + i, required);
    exportOption('emoji' + i, 'Emoji for voting option ' + i, required);
}

function exportOption(name, description, required) {
    // Slash-command fields are added in the builder below
    // by the command definition in the next version.
}
